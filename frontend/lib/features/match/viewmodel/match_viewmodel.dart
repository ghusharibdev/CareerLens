import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:material_ui/material_ui.dart';
import '../../../core/network/api_client.dart';
import '../../../core/constants/app_constants.dart';
import '../model/match_result_model.dart';

class MatchViewModel {
  bool loading = false;
  String? error;
  MatchResultModel? result;

  void restoreResult(Object? savedResult) {
    result = savedResult is Map<String, dynamic>
        ? MatchResultModel.fromMap(savedResult)
        : null;
  }

  Future<void> analyzeMatch(String jobId, String jobDescription, VoidCallback onUpdate) async {
    if (loading) return;
    loading = true;
    error = null;
    onUpdate();

    try {
      final response = await ApiClient().dio.post(
        AppConstants.matchEndpoint,
        data: {'jobDescription': jobDescription},
      );

      final analysis = MatchResultModel.fromMap(response.data['result']);

      // Save result back to Firestore under this job
      await FirebaseFirestore.instance.collection('jobs').doc(jobId).update({
        'matchScore': analysis.matchScore,
        'matchResult': analysis.toMap(),
      });

      result = analysis;
    } catch (err) {
      error = ApiClient.errorMessage(err, 'Could not save the match analysis. Try again.');
    } finally {
      loading = false;
      onUpdate();
    }
  }
}
