from rest_framework.permissions import BasePermission

from apps.accounts.models import User


class IsActiveUser(BasePermission):
    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        return bool(user and user.is_authenticated and user.is_active)


class IsAdmin(BasePermission):
    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.role == User.Role.ADMIN
        )


class AdminWriteActiveReadMixin:
    permission_classes = (IsActiveUser,)
    admin_write_actions = ("create", "update", "partial_update", "destroy")

    def get_permissions(self):
        if self.action in self.admin_write_actions:
            return [IsAdmin()]
        return [IsActiveUser()]
