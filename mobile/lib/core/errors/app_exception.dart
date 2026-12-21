import 'package:dio/dio.dart';

/// Base class for all typed application exceptions.
sealed class AppException implements Exception {
  const AppException(this.message, {this.statusCode});

  final String message;
  final int? statusCode;

  @override
  String toString() => '$runtimeType(statusCode: $statusCode, message: $message)';
}

final class NetworkException extends AppException {
  const NetworkException([
    super.message = 'Unable to connect. Please check your internet connection.',
  ]);
}

final class UnauthorizedException extends AppException {
  const UnauthorizedException([
    super.message = 'Your session has expired. Please sign in again.',
  ]) : super(statusCode: 401);
}

final class ForbiddenException extends AppException {
  const ForbiddenException([
    super.message = 'You do not have permission to perform this action.',
  ]) : super(statusCode: 403);
}

final class NotFoundException extends AppException {
  const NotFoundException([
    super.message = 'The requested resource was not found.',
  ]) : super(statusCode: 404);
}

final class ValidationException extends AppException {
  const ValidationException(
    super.message, {
    super.statusCode = 400,
  });
}

final class ServerException extends AppException {
  const ServerException([
    super.message = 'Something went wrong on our end. Please try again later.',
    int? statusCode,
  ]) : super(statusCode: statusCode);
}

/// Maps [DioException] into a typed [AppException].
AppException mapDioException(DioException error) {
  switch (error.type) {
    case DioExceptionType.connectionTimeout:
    case DioExceptionType.sendTimeout:
    case DioExceptionType.receiveTimeout:
    case DioExceptionType.connectionError:
      return const NetworkException();
    case DioExceptionType.badResponse:
      final status = error.response?.statusCode;
      final data = error.response?.data;
      final serverMessage = _extractMessage(data);
      return switch (status) {
        400 || 422 => ValidationException(
            serverMessage ?? 'Invalid request parameters.',
            statusCode: status,
          ),
        401 => UnauthorizedException(serverMessage ?? 'Authentication required.'),
        403 => ForbiddenException(serverMessage ?? 'Access denied.'),
        404 => NotFoundException(serverMessage ?? 'Resource not found.'),
        _ => ServerException(
            serverMessage ?? 'Server error occurred.',
            status,
          ),
      };
    case DioExceptionType.cancel:
      return const NetworkException('Request was cancelled.');
    case DioExceptionType.badCertificate:
      return const NetworkException('Secure connection failed.');
    case DioExceptionType.unknown:
    default:
      return const NetworkException();
  }
}

String? _extractMessage(dynamic data) {
  if (data is Map<String, dynamic>) {
    final msg = data['message'] ?? data['error'];
    if (msg is String && msg.isNotEmpty) return msg;
  }
  return null;
}
