package httpapi

import (
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/nt1r/babylog/backend/internal/vaccines"
)

// vaccinesHandler 处理疫苗接种计划、模板库、自定义添加、单剂更新、批量操作与删除接口。
// 路由组已挂载 requireBabyOwnershipMiddleware（校验归属并注入完整宝宝档案），处理器直接透传 *baby.Profile 给 vaccines.Store。
type vaccinesHandler struct {
	store  *vaccines.Store
	logger *slog.Logger
}

func newVaccinesHandler(store *vaccines.Store, logger *slog.Logger) *vaccinesHandler {
	return &vaccinesHandler{
		store:  store,
		logger: logger,
	}
}

// registerRoutes 注册疫苗路由；静态子路径显式排在 /:id 之前，避免路由语义歧义。
func (h *vaccinesHandler) registerRoutes(group *gin.RouterGroup) {
	group.GET("", h.getOverview)
	group.GET("/catalog", h.getCatalog)
	group.POST("/from-template", h.addFromTemplate)
	group.POST("/batch", h.batchUpdate)
	group.POST("", h.createCustom)
	group.PUT("/:id", h.updateDose)
	group.DELETE("/template/:code", h.deleteTemplate)
	group.DELETE("/:id", h.deleteDose)
}

// getOverview 处理 GET /api/babies/:babyId/vaccines，按请求时区返回完整疫苗计划与提醒概览（200）。
func (h *vaccinesHandler) getOverview(c *gin.Context) {
	profile, loc, ok := parseBabyTimezoneContext(c)
	if !ok {
		return
	}
	overview, err := h.store.GetOverview(c.Request.Context(), profile, loc)
	if err != nil {
		writeAPIError(c, h.logger, "getVaccineOverview", err)
		return
	}
	c.JSON(http.StatusOK, overview)
}

// getCatalog 处理 GET /api/babies/:babyId/vaccines/catalog，返回内置自费疫苗模板库及已加入状态（200）。
func (h *vaccinesHandler) getCatalog(c *gin.Context) {
	babyID, ok := mustBabyID(c)
	if !ok {
		return
	}
	catalog, err := h.store.GetOptionalCatalog(c.Request.Context(), babyID)
	if err != nil {
		writeAPIError(c, h.logger, "getVaccineCatalog", err)
		return
	}
	c.JSON(http.StatusOK, catalog)
}

// addFromTemplate 处理 POST /api/babies/:babyId/vaccines/from-template，按默认或定制排期导入自费模板（201 / 409）。
func (h *vaccinesHandler) addFromTemplate(c *gin.Context) {
	profile, loc, ok := parseBabyTimezoneContext(c)
	if !ok {
		return
	}
	var input vaccines.AddTemplateInput
	if status, msg := decodeJSONBody(c, &input); status != 0 {
		c.JSON(status, gin.H{"error": msg})
		return
	}
	doses, err := h.store.AddFromTemplate(c.Request.Context(), profile, loc, input)
	if err != nil {
		writeAPIError(c, h.logger, "addVaccineTemplate", err)
		return
	}
	c.JSON(http.StatusCreated, gin.H{"doses": doses})
}

// createCustom 处理 POST /api/babies/:babyId/vaccines，新增单剂或多剂自定义疫苗（201）。
func (h *vaccinesHandler) createCustom(c *gin.Context) {
	profile, loc, ok := parseBabyTimezoneContext(c)
	if !ok {
		return
	}
	var input vaccines.CreateCustomInput
	if status, msg := decodeJSONBody(c, &input); status != 0 {
		c.JSON(status, gin.H{"error": msg})
		return
	}
	doses, err := h.store.CreateCustom(c.Request.Context(), profile, loc, input)
	if err != nil {
		writeAPIError(c, h.logger, "createCustomVaccine", err)
		return
	}
	c.JSON(http.StatusCreated, gin.H{"doses": doses})
}

// updateDose 处理 PUT /api/babies/:babyId/vaccines/:id，更新单剂状态、排期、预约或接种记录（200 / 404）。
func (h *vaccinesHandler) updateDose(c *gin.Context) {
	profile, loc, ok := parseBabyTimezoneContext(c)
	if !ok {
		return
	}
	id, ok := parseIDParam(c)
	if !ok {
		return
	}
	var input vaccines.UpdateDoseInput
	if status, msg := decodeJSONBody(c, &input); status != 0 {
		c.JSON(status, gin.H{"error": msg})
		return
	}
	dose, err := h.store.UpdateDose(c.Request.Context(), profile, id, loc, input)
	if err != nil {
		writeAPIError(c, h.logger, "updateVaccineDose", err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"dose": dose})
}

// batchUpdate 处理 POST /api/babies/:babyId/vaccines/batch，在单事务内批量预约或批量标记已接种（200 / 404）。
func (h *vaccinesHandler) batchUpdate(c *gin.Context) {
	profile, loc, ok := parseBabyTimezoneContext(c)
	if !ok {
		return
	}
	var input vaccines.BatchUpdateInput
	if status, msg := decodeJSONBody(c, &input); status != 0 {
		c.JSON(status, gin.H{"error": msg})
		return
	}
	doses, err := h.store.BatchUpdate(c.Request.Context(), profile, loc, input)
	if err != nil {
		writeAPIError(c, h.logger, "batchUpdateVaccines", err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"doses": doses})
}

// deleteTemplate 处理 DELETE /api/babies/:babyId/vaccines/template/:code，整套移出已加入的自费模板（200 / 400 / 404）。
func (h *vaccinesHandler) deleteTemplate(c *gin.Context) {
	babyID, ok := mustBabyID(c)
	if !ok {
		return
	}
	if err := h.store.DeleteTemplate(c.Request.Context(), babyID, c.Param("code")); err != nil {
		writeAPIError(c, h.logger, "deleteVaccineTemplate", err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"deleted": true})
}

// deleteDose 处理 DELETE /api/babies/:babyId/vaccines/:id，删除单剂自定义或自费剂次并重排剩余编号（200 / 400 / 404）。
func (h *vaccinesHandler) deleteDose(c *gin.Context) {
	babyID, ok := mustBabyID(c)
	if !ok {
		return
	}
	id, ok := parseIDParam(c)
	if !ok {
		return
	}
	if err := h.store.DeleteDose(c.Request.Context(), babyID, id); err != nil {
		writeAPIError(c, h.logger, "deleteVaccineDose", err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"deleted": true})
}
