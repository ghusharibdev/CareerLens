class MatchResultModel {
  final int matchScore;
  final List<String> matchedSkills;
  final List<String> skillGaps;
  final List<String> talkingPoints;
  final List<String> suggestedQuestions;

  MatchResultModel({
    required this.matchScore,
    required this.matchedSkills,
    required this.skillGaps,
    required this.talkingPoints,
    required this.suggestedQuestions,
  });

  factory MatchResultModel.fromMap(Map<String, dynamic> map) {
    List<String> strings(Object? value) =>
        value is List ? value.whereType<String>().toList() : [];
    final score = map['matchScore'];
    return MatchResultModel(
      matchScore: score is num && score.isFinite ? score.round().clamp(0, 100).toInt() : 0,
      matchedSkills: strings(map['matchedSkills']),
      skillGaps: strings(map['skillGaps']),
      talkingPoints: strings(map['talkingPoints']),
      suggestedQuestions: strings(map['suggestedQuestions']),
    );
  }

  Map<String, dynamic> toMap() => {
    'matchScore': matchScore,
    'matchedSkills': matchedSkills,
    'skillGaps': skillGaps,
    'talkingPoints': talkingPoints,
    'suggestedQuestions': suggestedQuestions,
  };
}
