import { permissionGateway } from '../services/permissionGateway.js';
import { auditService } from '../services/auditService.js';

export const getUserPermissions = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const permissions = permissionGateway.getUserPermissions(userId);
    res.json({ success: true, data: { userId, permissions } });
  } catch (err) {
    next(err);
  }
};

export const updateUserPermissions = async (req, res, next) => {
  try {
    const { userId = 'guest_user', permissions } = req.body;
    const updated = permissionGateway.setUserPermissions(userId, permissions);
    await auditService.logEvent({
      userId,
      action: 'UPDATE_USER_PERMISSIONS',
      riskLevel: 'MODERATE',
      decision: 'ALLOWED',
      reasonCode: 'USER_PERMISSION_CHANGED',
      metadata: { permissions: updated }
    });
    res.json({ success: true, data: { userId, permissions: updated } });
  } catch (err) {
    next(err);
  }
};

export const getAuditLogs = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { limit = 50 } = req.query;
    const logs = await auditService.getAuditLogs(userId, parseInt(limit, 10));
    res.json({ success: true, data: { userId, auditLogs: logs } });
  } catch (err) {
    next(err);
  }
};

