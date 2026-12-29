from rest_framework.exceptions import ValidationError


def validated_single_query_param(request, param_name: str, serializer_class):
    values = request.query_params.getlist(param_name)
    if len(values) > 1:
        raise ValidationError(
            {param_name: f"Only one {param_name} value is allowed."}
        )

    data = {param_name: values[0]} if values else {}
    serializer = serializer_class(data=data)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data.get(param_name)
