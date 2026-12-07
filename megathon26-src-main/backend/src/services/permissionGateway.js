import { TOOL_RISK_REGISTRY, RISK_LEVELS } from '../config/toolRiskRegistry.js';
import { verifyConfirmationToken } from '../utils/securityUtils.js';
import { auditService } from './auditService.js';

export class PermissionGateway {
  constructor() {
    this.userPermissionsOverride = new Map(); // key: userId -> object of enabled/disabled capabilities
  }

  getUserPermissions(userId) {
    if (this.userPermissionsOverride.has(userId)) {
      return this.userPermissionsOverride.get(userId);
    }
    return {
      allowMemoryPersonalization: true,
      allowOrderExecution: true,
      allowDataExport: true
    };
  }

  setUserPermissions(userId, permissions = {}) {
    const current = this.getUserPermissions(userId);
    const updated = { ...current, ...permissions };
    this.userPermissionsOverride.set(userId, updated);
    return updated;
  }

  /**
   * Central Authorization Decision Engine for Agent Tools and Protected Endpoints
   */
  async evaluatePermission({
    userId = 'guest_user',
    action,
    targetUserId,
    resource = 'system',
    details = {},
    confirmationToken = null
  }) {
    const correlationId = `perm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // 1. Unknown action -> Deny by default
    const toolSpec = TOOL_RISK_REGISTRY[action];
    if (!toolSpec) {
      await auditService.logEvent({
        userId,
        action: action || 'UNKNOWN_ACTION',
        riskLevel: 'HIGH',
        decision: 'DENIED',
        reasonCode: 'UNRECOGNIZED_TOOL_ACTION',
        correlationId,
        metadata: { resource }
      });
      return {
        allowed: false,
        reasonCode: 'UNRECOGNIZED_TOOL_ACTION',
        riskLevel: 'HIGH',
        message: `Action '${action}' is not defined in permission registry.`
      };
    }

    const { riskLevel, requiresConfirmation, description } = toolSpec;

    // 2. Cross-user data boundary check
    if (targetUserId && targetUserId !== userId && userId !== 'system_admin') {
      await auditService.logEvent({
        userId,
        action,
        riskLevel,
        decision: 'DENIED',
        reasonCode: 'CROSS_USER_ACCESS_FORBIDDEN',
        correlationId,
        metadata: { targetUserId }
      });
      return {
        allowed: false,
        reasonCode: 'CROSS_USER_ACCESS_FORBIDDEN',
        riskLevel,
        message: `User '${userId}' is forbidden from accessing resources of user '${targetUserId}'.`
      };
    }

    // 3. User explicit permission toggle checks
    const userPerms = this.getUserPermissions(userId);
    if (action === 'EXECUTE_ORDER_PAYMENT' && !userPerms.allowOrderExecution) {
      await auditService.logEvent({
        userId,
        action,
        riskLevel,
        decision: 'DENIED',
        reasonCode: 'PERMISSION_REVOKED_BY_USER',
        correlationId
      });
      return {
        allowed: false,
        reasonCode: 'PERMISSION_REVOKED_BY_USER',
        riskLevel,
        message: 'Order & payment execution capability has been disabled in user security settings.'
      };
    }

    // 4. Server-enforced explicit confirmation check for HIGH and FINANCIAL_IRREVERSIBLE actions
    if (requiresConfirmation) {
      if (!confirmationToken) {
        await auditService.logEvent({
          userId,
          action,
          riskLevel,
          decision: 'CONFIRMATION_REQUIRED',
          reasonCode: 'MISSING_SERVER_CONFIRMATION_TOKEN',
          correlationId,
          metadata: { description }
        });
        return {
          allowed: false,
          requiresConfirmation: true,
          reasonCode: 'MISSING_SERVER_CONFIRMATION_TOKEN',
          riskLevel,
          message: `Explicit server confirmation is required for high-risk operation: ${description}.`
        };
      }

      // Verify server-signed confirmation token
      const tokenResult = verifyConfirmationToken(confirmationToken, { userId, action, details });
      if (!tokenResult.valid) {
        await auditService.logEvent({
          userId,
          action,
          riskLevel,
          decision: 'DENIED',
          reasonCode: tokenResult.reason,
          correlationId
        });
        return {
          allowed: false,
          requiresConfirmation: true,
          reasonCode: tokenResult.reason,
          riskLevel,
          message: `Confirmation token validation failed (${tokenResult.reason}). Please confirm transaction again.`
        };
      }
    }

    // 5. Authorization granted
    await auditService.logEvent({
      userId,
      action,
      riskLevel,
      decision: 'ALLOWED',
      reasonCode: 'POLICY_PERMITTED',
      correlationId
    });

    return {
      allowed: true,
      reasonCode: 'POLICY_PERMITTED',
      riskLevel,
      correlationId
    };
  }
}

export const permissionGateway = new PermissionGateway();

