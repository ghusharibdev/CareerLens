import 'dart:typed_data';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:dio/dio.dart' as dio;
import 'package:material_ui/material_ui.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/network/api_client.dart';
import '../model/resume_model.dart';

class ResumeViewModel {
  ResumeModel? resume;
  bool loading = false;
  String? error;
  String? statusMessage;

  Future<void> loadResume(VoidCallback onUpdate) async {
    loading = true;
    error = null;
    statusMessage = 'Loading resume...';
    onUpdate();
    try {
      final uid = FirebaseAuth.instance.currentUser?.uid;
      if (uid == null) {
        error = 'Sign in to view your resume.';
        return;
      }
      final doc = await FirebaseFirestore.instance
          .collection('resumes')
          .doc(uid)
          .get();
      final data = doc.data();
      resume = data == null ? null : ResumeModel.fromMap(data);
    } catch (_) {
      error = 'Could not load your resume. Please try again.';
    } finally {
      loading = false;
      statusMessage = null;
      onUpdate();
    }
  }

  Future<void> uploadResumeBytes(
    Uint8List bytes,
    String fileName,
    VoidCallback onUpdate,
  ) async {
    if (loading) return;
    final uid = FirebaseAuth.instance.currentUser?.uid;
    if (uid == null || bytes.isEmpty || bytes.length > AppConstants.maxResumeBytes) {
      error = uid == null
          ? 'Sign in to upload a resume.'
          : 'Choose a nonempty PDF that is 5 MiB or smaller.';
      onUpdate();
      return;
    }

    loading = true;
    error = null;
    statusMessage = 'Indexing resume...';
    onUpdate();
    try {
      await ApiClient().dio.post(
        AppConstants.resumeEmbedEndpoint,
        data: dio.FormData.fromMap({
          'resume': dio.MultipartFile.fromBytes(bytes, filename: fileName),
        }),
        options: dio.Options(receiveTimeout: const Duration(minutes: 3)),
      );
      await loadResume(onUpdate);
    } catch (err) {
      error = ApiClient.errorMessage(err, 'Could not upload your resume.');
    } finally {
      loading = false;
      statusMessage = null;
      onUpdate();
    }
  }
}
