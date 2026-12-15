import 'package:dio/dio.dart';
import 'package:firebase_auth/firebase_auth.dart';
import '../constants/app_constants.dart';

class ApiClient {
  static final ApiClient _instance = ApiClient._internal();
  factory ApiClient() => _instance;

  ApiClient._internal() {
    dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        try {
          final token = await FirebaseAuth.instance.currentUser?.getIdToken();
          if (token == null) {
            handler.reject(DioException(
              requestOptions: options,
              message: 'Sign in to continue.',
            ));
            return;
          }
          options.headers['Authorization'] = 'Bearer $token';
          handler.next(options);
        } catch (_) {
          handler.reject(DioException(
            requestOptions: options,
            message: 'Could not refresh your session. Try signing in again.',
          ));
        }
      },
    ));
  }

  final Dio dio = Dio(BaseOptions(
    baseUrl: AppConstants.baseUrl,
    connectTimeout: const Duration(seconds: 15),
    sendTimeout: const Duration(seconds: 30),
    receiveTimeout: const Duration(seconds: 90),
  ));

  static String errorMessage(Object error, String fallback) {
    if (error is! DioException) return fallback;
    final data = error.response?.data;
    if (data is Map && data['error'] is String) return data['error'] as String;
    if (error.type == DioExceptionType.connectionError ||
        error.type == DioExceptionType.connectionTimeout) {
      return 'Could not reach the CareerLens API. Check the connection and try again.';
    }
    return error.type == DioExceptionType.unknown
        ? error.message ?? fallback
        : fallback;
  }
}
