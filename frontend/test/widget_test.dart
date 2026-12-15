import 'package:careerlens/features/match/model/match_result_model.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('an existing numeric score and partially invalid lists can be read', () {
    final result = MatchResultModel.fromMap({
      'matchScore': 78.5,
      'matchedSkills': ['Dart', null, 42],
      'skillGaps': 'invalid legacy value',
    });

    expect(result.matchScore, 79);
    expect(result.matchedSkills, ['Dart']);
    expect(result.skillGaps, isEmpty);
  });
}
