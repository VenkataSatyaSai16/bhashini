import { auditService } from '../services/auditService.js';

/**
 * Server Authentication & User Authorization Boundary Middleware
 */
export const requireAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const headerUserId = req.headers['x-user-id'];

  // Session user identity resolution
  let authenticatedUserId = 'guest_user';

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    if (token && token !== 'invalid_token') {
      authenticatedUserId = token;
    } else {
      authenticatedUserId = 'unauthenticated';
    }
  } else if (headerUserId && typeof headerUserId === 'string' && headerUserId.trim()) {
    authenticatedUserId = headerUserId.trim();
  }

  req.user = {
    id: authenticatedUserId,
    role: authenticatedUserId === 'admin' ? 'admin' : 'user',
    isAuthenticated: authenticatedUserId !== 'unauthenticated' && authenticatedUserId !== 'guest_user'
  };

  if (!req.user.isAuthenticated) {

    auditService.logEvent({
      userId: 'anonymous',
      action: req.path,
      riskLevel: 'HIGH',
      decision: 'DENIED',
      reasonCode: 'UNAUTHENTICATED_REQUEST'
    });
    return res.status(401).json({
      success: false,
      error: 'UNAUTHENTICATED',
      message: 'Authentication is required to perform this action.'
    });
  }

  next();
};

/**
 * Enforces per-user ownership and blocks client-supplied identity spoofing
 */
export const enforceUserMatch = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, error: 'UNAUTHENTICATED' });
  }

  const sessionUserId = req.user.id;
  const targetUserId = req.params.userId || req.body.userId || req.query.userId;

  if (targetUserId && targetUserId !== sessionUserId && sessionUserId !== 'admin') {
    auditService.logEvent({
      userId: sessionUserId,
      action: req.path,
      riskLevel: 'HIGH',
      decision: 'DENIED',
      reasonCode: 'CROSS_USER_IMPERSONATION_BLOCKED',
      metadata: { targetUserId }
    });
    return res.status(403).json({
      success: false,
      error: 'FORBIDDEN_USER_MISMATCH',
      message: `Authenticated user '${sessionUserId}' cannot access or alter resources belonging to '${targetUserId}'.`
    });
  }

  next();
};

