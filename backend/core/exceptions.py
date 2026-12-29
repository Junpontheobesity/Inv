import logging

from django.http import Http404
from rest_framework.exceptions import (
    APIException,
    AuthenticationFailed,
    MethodNotAllowed,
    NotAcceptable,
    NotAuthenticated,
    NotFound,
    ParseError,
    PermissionDenied,
    Throttled,
    UnsupportedMediaType,
    ValidationError,
)
from rest_framework.response import Response
from rest_framework.views import exception_handler


logger = logging.getLogger(__name__)
audit_logger = logging.getLogger("core.audit")


class InvalidStatusTransition(APIException):
    status_code = 409
    default_code = "invalid_status_transition"
    default_detail = "The purchase order status transition is not allowed."

    def __init__(self, *, current_status, requested_action):
        super().__init__()
        self.detail = {
            "current_status": current_status,
            "requested_action": requested_action,
        }


class InsufficientStock(APIException):
    status_code = 409
    default_code = "insufficient_stock"
    default_detail = "The requested quantity exceeds stock on hand."


class OverReceipt(APIException):
    status_code = 409
    default_code = "over_receipt"
    default_detail = "The receipt quantity exceeds the outstanding PO quantity."


class DuplicateSerial(APIException):
    status_code = 409
    default_code = "duplicate_serial"
    default_detail = "The serial number is already in use."


class IdempotencyConflict(APIException):
    status_code = 409
    default_code = "idempotency_conflict"
    default_detail = (
        "The request key was already used with a different stock operation or payload."
    )


class ResourceInUse(APIException):
    status_code = 409
    default_code = "resource_in_use"
    default_detail = (
        "This record cannot be deleted because it is referenced by other records."
    )

    def __init__(self, message: str | None = None, *, details: dict | None = None):
        super().__init__()
        self.message = message or self.default_detail
        self.detail = details if details is not None else self.message


_STATUS_ERROR_MAP: dict[int, tuple[str, str]] = {
    400: ("validation_error", "Validation error."),
    401: (
        "not_authenticated",
        "Authentication credentials were not provided or are invalid.",
    ),
    403: (
        "permission_denied",
        "You do not have permission to perform this action.",
    ),
    404: ("not_found", "The requested resource was not found."),
    405: ("method_not_allowed", "Method not allowed."),
    406: (
        "not_acceptable",
        "Could not satisfy the request Accept header.",
    ),
    415: ("unsupported_media_type", "Unsupported media type in request."),
    429: ("throttled", "Request limit exceeded."),
}

_EXCEPTION_STATUS_MAP: tuple[tuple[type | tuple[type, ...], int], ...] = (
    ((ValidationError, ParseError), 400),
    ((AuthenticationFailed, NotAuthenticated), 401),
    (PermissionDenied, 403),
    ((NotFound, Http404), 404),
    (MethodNotAllowed, 405),
    (NotAcceptable, 406),
    (UnsupportedMediaType, 415),
    (Throttled, 429),
)


def _resolve_error_metadata(exc, drf_response) -> tuple[int, str, str]:
    if isinstance(exc, InvalidStatusTransition):
        return (
            409,
            "invalid_status_transition",
            "The purchase order status transition is not allowed.",
        )
    if isinstance(exc, ResourceInUse):
        return 409, exc.default_code, exc.message
    if isinstance(
        exc,
        (InsufficientStock, OverReceipt, DuplicateSerial, IdempotencyConflict),
    ):
        return 409, exc.default_code, str(exc.default_detail)

    for exc_type, status_code in _EXCEPTION_STATUS_MAP:
        if isinstance(exc, exc_type):
            code, message = _STATUS_ERROR_MAP[status_code]
            return status_code, code, message

    if drf_response is not None:
        status_code = drf_response.status_code
        mapped = _STATUS_ERROR_MAP.get(status_code)
        if mapped is not None:
            return status_code, mapped[0], mapped[1]
        logger.exception("Unhandled API exception", exc_info=exc)
        return status_code, "unexpected_error", "An unexpected error occurred."

    logger.exception("Unhandled API exception", exc_info=exc)
    return 500, "unexpected_error", "An unexpected error occurred."


def _details(detail):
    if isinstance(detail, dict):
        return detail
    if isinstance(detail, (list, tuple)):
        return {"detail": [str(item) for item in detail]}
    return {"detail": str(detail)}


def custom_exception_handler(exc, context):
    request = context.get("request") if isinstance(context, dict) else None

    if isinstance(exc, PermissionDenied):
        user = getattr(request, "user", None) if request is not None else None
        user_id = getattr(user, "id", None)
        role = getattr(user, "role", None)
        method = getattr(request, "method", "-") if request is not None else "-"
        path = getattr(request, "path", "-") if request is not None else "-"
        audit_logger.warning(
            "permission_denied event=permission_denied user_id=%s role=%s method=%s path=%s",
            user_id or "-",
            role or "-",
            method,
            path,
        )
    elif isinstance(
        exc,
        (
            InsufficientStock,
            OverReceipt,
            InvalidStatusTransition,
            DuplicateSerial,
            IdempotencyConflict,
        ),
    ):
        detail = getattr(exc, "detail", {})
        audit_logger.warning(
            "stock_error event=stock_error code=%s detail=%s",
            getattr(exc, "default_code", exc.__class__.__name__.lower()),
            str(detail),
        )
    elif isinstance(exc, ValidationError):
        view = context.get("view") if isinstance(context, dict) else None
        view_name = view.__class__.__name__ if view is not None else "-"
        if "stock" in view_name.lower():
            audit_logger.warning(
                "stock_error event=stock_error code=validation_error view=%s",
                view_name,
            )

    if getattr(request, "path", "").endswith("/auth/login/") and isinstance(exc, Throttled):
        audit_logger.warning(
            "login_throttled event=login_throttled method=%s path=%s",
            getattr(request, "method", "-"),
            getattr(request, "path", "-"),
        )

    drf_response = exception_handler(exc, context)
    headers = dict(drf_response.headers) if drf_response is not None else {}
    status_code, code, message = _resolve_error_metadata(exc, drf_response)

    response_detail = (
        {}
        if status_code >= 500 or code == "unexpected_error"
        else getattr(exc, "detail", {})
    )
    return Response(
        {
            "code": code,
            "message": message,
            "details": _details(response_detail),
        },
        status=status_code,
        headers=headers or None,
    )
