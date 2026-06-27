from functools import wraps
from flask import jsonify


def roles_allowed(*roles):
    """
    Decorator factory that restricts a route to users whose role
    is in the provided list.

    Must be used after @auth_required (which injects current_user).

    Usage:
        @auth_required
        @roles_allowed('Admin', 'Volunteer')
        def my_route(current_user):
            ...
    """
    def decorator(f):
        @wraps(f)
        def decorated_function(current_user, *args, **kwargs):
            if current_user.get('role') not in roles:
                return jsonify({
                    "success": False,
                    "message": f"Access denied. Required role(s): {', '.join(roles)}"
                }), 403
            return f(current_user, *args, **kwargs)
        return decorated_function
    return decorator
