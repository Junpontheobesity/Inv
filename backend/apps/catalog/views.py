from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import status, viewsets
from rest_framework.filters import SearchFilter
from rest_framework.response import Response

from core.mixins import CatalogImageViewMixin
from core.permissions import AdminWriteActiveReadMixin

from .models import Category, Product
from .serializers import CategorySerializer, ProductSerializer
from .services import LOW_STOCK_Q, OUT_OF_STOCK_Q, delete_category


@extend_schema(tags=["categories"])
class CategoryViewSet(
    AdminWriteActiveReadMixin,
    CatalogImageViewMixin,
    viewsets.ModelViewSet,
):
    queryset = Category.objects.defer("image").order_by("name", "id")
    serializer_class = CategorySerializer
    http_method_names = ("get", "post", "patch", "delete", "head", "options")

    @extend_schema(summary="List categories", description="Permissions: authenticated active user.")
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(summary="Retrieve a category", description="Permissions: authenticated active user.")
    def retrieve(self, request, *args, **kwargs):
        return super().retrieve(request, *args, **kwargs)

    @extend_schema(
        summary="Create a category",
        description="Permissions: admin only.",
        responses={
            201: CategorySerializer,
            400: OpenApiResponse(description="validation_error."),
            401: OpenApiResponse(description="not_authenticated."),
            403: OpenApiResponse(description="permission_denied."),
            500: OpenApiResponse(description="unexpected_error."),
        },
    )
    def create(self, request, *args, **kwargs):
        return super().create(request, *args, **kwargs)

    @extend_schema(
        summary="Update a category",
        description="Permissions: admin only.",
        responses={
            200: CategorySerializer,
            400: OpenApiResponse(description="validation_error."),
            401: OpenApiResponse(description="not_authenticated."),
            403: OpenApiResponse(description="permission_denied."),
            404: OpenApiResponse(description="not_found."),
            500: OpenApiResponse(description="unexpected_error."),
        },
    )
    def partial_update(self, request, *args, **kwargs):
        return super().partial_update(request, *args, **kwargs)

    @extend_schema(
        summary="Delete a category",
        description="Permissions: admin only. Blocked with 409 if referenced by products.",
        responses={
            204: OpenApiResponse(description="Deleted."),
            401: OpenApiResponse(description="not_authenticated."),
            403: OpenApiResponse(description="permission_denied."),
            404: OpenApiResponse(description="not_found."),
            409: OpenApiResponse(description="resource_in_use."),
            500: OpenApiResponse(description="unexpected_error."),
        },
    )
    def destroy(self, request, *args, **kwargs):
        delete_category(category=self.get_object())
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema(tags=["products"])
class ProductViewSet(
    AdminWriteActiveReadMixin,
    CatalogImageViewMixin,
    viewsets.ModelViewSet,
):
    queryset = (
        Product.objects.select_related("category")
        .defer("image", "category__image")
        .order_by("name", "id")
    )
    serializer_class = ProductSerializer
    http_method_names = ("get", "post", "patch", "head", "options")
    filter_backends = (DjangoFilterBackend, SearchFilter)
    filterset_fields = ("category", "is_active")
    search_fields = ("sku", "name")

    def get_queryset(self):
        queryset = super().get_queryset()
        if self.request.query_params.get("low_stock", "").lower() == "true":
            queryset = queryset.filter(LOW_STOCK_Q)
        if (
            self.request.query_params.get("out_of_stock", "").lower()
            == "true"
        ):
            queryset = queryset.filter(OUT_OF_STOCK_Q)
        return queryset

    @extend_schema(
        summary="List products",
        description="Permissions: authenticated active user.",
        parameters=[
            OpenApiParameter(
                name="search",
                description="Case-insensitive search across SKU and name.",
                required=False,
                type=str,
            ),
            OpenApiParameter(
                name="category",
                description="Exact category ID.",
                required=False,
                type=int,
            ),
            OpenApiParameter(
                name="low_stock",
                description="Set to true for active products below or at reorder level.",
                required=False,
                type=bool,
            ),
            OpenApiParameter(
                name="out_of_stock",
                description="Set to true for active products with zero on hand.",
                required=False,
                type=bool,
            ),
            OpenApiParameter(
                name="is_active",
                description="Filter by active state.",
                required=False,
                type=bool,
            ),
        ],
        responses={
            200: OpenApiResponse(response=ProductSerializer(many=True)),
            400: OpenApiResponse(description="validation_error."),
            401: OpenApiResponse(description="not_authenticated."),
            403: OpenApiResponse(description="permission_denied."),
            500: OpenApiResponse(description="unexpected_error."),
        },
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(
        summary="Retrieve a product",
        description="Permissions: authenticated active user.",
        responses={
            200: ProductSerializer,
            401: OpenApiResponse(description="not_authenticated."),
            403: OpenApiResponse(description="permission_denied."),
            404: OpenApiResponse(description="not_found."),
            500: OpenApiResponse(description="unexpected_error."),
        },
    )
    def retrieve(self, request, *args, **kwargs):
        return super().retrieve(request, *args, **kwargs)

    @extend_schema(
        summary="Create a product",
        description="Permissions: admin only.",
        responses={
            201: ProductSerializer,
            400: OpenApiResponse(description="validation_error."),
            401: OpenApiResponse(description="not_authenticated."),
            403: OpenApiResponse(description="permission_denied."),
            500: OpenApiResponse(description="unexpected_error."),
        },
    )
    def create(self, request, *args, **kwargs):
        return super().create(request, *args, **kwargs)

    @extend_schema(
        summary="Update or deactivate a product",
        description="Permissions: admin only.",
        responses={
            200: ProductSerializer,
            400: OpenApiResponse(description="validation_error."),
            401: OpenApiResponse(description="not_authenticated."),
            403: OpenApiResponse(description="permission_denied."),
            404: OpenApiResponse(description="not_found."),
            500: OpenApiResponse(description="unexpected_error."),
        },
    )
    def partial_update(self, request, *args, **kwargs):
        return super().partial_update(request, *args, **kwargs)
