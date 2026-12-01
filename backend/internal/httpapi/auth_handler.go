package httpapi

import (
	"errors"
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/nt1r/babylog/backend/internal/auth"
)

type authHandler struct {
	store        *auth.Store
	cookieSecure bool
	logger       *slog.Logger
}

func newAuthHandler(store *auth.Store, cookieSecure bool, logger *slog.Logger) *authHandler {
	return &authHandler{
		store:        store,
		cookieSecure: cookieSecure,
		logger:       logger,
	}
}

// getSession 处理 GET /api/auth/session，恢复有效用户会话；若携带过期、无效或已停用用户的 Cookie 则下发清除指令。
func (h *authHandler) getSession(c *gin.Context) {
	token, hasCookie := readSessionCookie(c.Request)
	user, err := h.store.GetSession(c.Request.Context(), token)
	if err != nil {
		h.logger.Error("getSession failed", "error", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器暂时无法处理请求"})
		return
	}
	if user == nil && hasCookie {
		clearSessionCookie(c, h.cookieSecure)
	}
	c.JSON(http.StatusOK, gin.H{"user": user})
}

// login 处理 POST /api/auth/login，完成强类型严格 JSON 解码并委托 auth.Store 执行长度守卫、限流、凭据验证与会话轮换。
func (h *authHandler) login(c *gin.Context) {
	var input struct {
		Username *string `json:"username"`
		Password *string `json:"password"`
	}
	if status, msg := decodeJSONBodyLimited(c, maxAuthBodyBytes, "请使用 JSON 格式提交登录信息", "登录信息不是有效的 JSON", &input); status != 0 {
		c.JSON(status, gin.H{"error": msg})
		return
	}
	if input.Username == nil || input.Password == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请输入有效的用户名和密码"})
		return
	}

	previousToken, _ := readSessionCookie(c.Request)
	user, newToken, err := h.store.Login(c.Request.Context(), *input.Username, *input.Password, previousToken)
	if err != nil {
		var valErr *auth.ValidationError
		switch {
		case errors.As(err, &valErr):
			c.JSON(http.StatusBadRequest, gin.H{"error": valErr.Error()})
		case errors.Is(err, auth.ErrRateLimited):
			c.JSON(http.StatusTooManyRequests, gin.H{"error": err.Error()})
		case errors.Is(err, auth.ErrInvalidCredentials):
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		case errors.Is(err, auth.ErrUserDisabled):
			c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
		default:
			h.logger.Error("login failed", "error", err)
			c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器暂时无法处理请求"})
		}
		return
	}

	setSessionCookie(c, newToken, auth.SessionMaxAgeSeconds, h.cookieSecure)
	c.JSON(http.StatusOK, gin.H{"user": user})
}

// changePassword 处理 POST /api/auth/change-password，允许已登录用户校验当前密码后自助改密，
// 清除 must_change_password 标记，轮换当前会话并吊销同账号其他全部会话。
func (h *authHandler) changePassword(c *gin.Context) {
	user, ok := mustAuthUser(c)
	if !ok {
		return
	}
	var input struct {
		CurrentPassword *string `json:"current_password"`
		NewPassword     *string `json:"new_password"`
	}
	if status, msg := decodeAuthJSONBody(c, &input); status != 0 {
		c.JSON(status, gin.H{"error": msg})
		return
	}
	if input.CurrentPassword == nil || input.NewPassword == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请输入有效的当前密码和新密码"})
		return
	}

	updatedUser, newToken, err := h.store.ChangePassword(c.Request.Context(), user.ID, *input.CurrentPassword, *input.NewPassword)
	if err != nil {
		var valErr *auth.ValidationError
		switch {
		case errors.Is(err, auth.ErrRateLimited):
			c.JSON(http.StatusTooManyRequests, gin.H{"error": err.Error()})
		case errors.As(err, &valErr):
			c.JSON(http.StatusBadRequest, gin.H{"error": valErr.Error()})
		case errors.Is(err, auth.ErrInvalidCredentials):
			c.JSON(http.StatusUnauthorized, gin.H{"error": "当前密码不正确", "code": "INVALID_CREDENTIALS"})
		case errors.Is(err, auth.ErrUserDisabled):
			clearSessionCookie(c, h.cookieSecure)
			c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
		case errors.Is(err, auth.ErrUserNotFound):
			clearSessionCookie(c, h.cookieSecure)
			c.JSON(http.StatusUnauthorized, gin.H{"error": "请先登录"})
		default:
			h.logger.Error("changePassword failed", "error", err)
			c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器暂时无法处理请求"})
		}
		return
	}

	setSessionCookie(c, newToken, auth.SessionMaxAgeSeconds, h.cookieSecure)
	c.JSON(http.StatusOK, gin.H{"user": updatedUser})
}

// logout 处理 POST /api/auth/logout，仅吊销当前调用方的会话并清除客户端 Cookie。
func (h *authHandler) logout(c *gin.Context) {
	token, _ := readSessionCookie(c.Request)
	if err := h.store.RevokeSession(c.Request.Context(), token); err != nil {
		h.logger.Error("revokeSession failed", "error", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "服务器暂时无法处理请求"})
		return
	}
	clearSessionCookie(c, h.cookieSecure)
	c.JSON(http.StatusOK, gin.H{"user": nil})
}

func readSessionCookie(r *http.Request) (string, bool) {
	cookie, err := r.Cookie(auth.SessionCookieName)
	if err != nil {
		return "", false
	}
	return cookie.Value, true
}

// setSessionCookie 下发会话 Cookie：
// HttpOnly 防脚本窃取，SameSite=Strict 防跨站携带，Secure 在直连 TLS 或显式配置 BABYLOG_COOKIE_SECURE=true 时开启。
func setSessionCookie(c *gin.Context, token string, maxAge int, forceSecure bool) {
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     auth.SessionCookieName,
		Value:    token,
		Path:     "/",
		MaxAge:   maxAge,
		HttpOnly: true,
		SameSite: http.SameSiteStrictMode,
		Secure:   forceSecure || c.Request.TLS != nil,
	})
}

func clearSessionCookie(c *gin.Context, forceSecure bool) {
	setSessionCookie(c, "", -1, forceSecure)
}
