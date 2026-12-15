import 'package:cloud_firestore/cloud_firestore.dart';

class JobModel {
  final String id;
  final String userId;
  final String title;
  final String company;
  final String jobDescription;
  final String status;
  final int? matchScore;
  final DateTime createdAt;

  JobModel({
    required this.id,
    required this.userId,
    required this.title,
    required this.company,
    required this.jobDescription,
    this.status = 'applied',
    this.matchScore,
    required this.createdAt,
  });

  factory JobModel.fromMap(Map<String, dynamic> map, String id) {
    final score = map['matchScore'];
    final createdAt = map['createdAt'];
    return JobModel(
      id: id,
      userId: map['userId'] ?? '',
      title: map['title'] ?? '',
      company: map['company'] ?? '',
      jobDescription: map['jobDescription'] ?? '',
      status: map['status'] ?? 'applied',
      matchScore: score is num && score.isFinite
          ? score.round().clamp(0, 100).toInt()
          : null,
      createdAt: createdAt is Timestamp ? createdAt.toDate() : DateTime.now(),
    );
  }

  Map<String, dynamic> toMap() => {
        'userId': userId,
        'title': title,
        'company': company,
        'jobDescription': jobDescription,
        'status': status,
        'matchScore': matchScore,
        'createdAt': createdAt,
      };

  JobModel copyWith({String? status, int? matchScore}) {
    return JobModel(
      id: id,
      userId: userId,
      title: title,
      company: company,
      jobDescription: jobDescription,
      status: status ?? this.status,
      matchScore: matchScore ?? this.matchScore,
      createdAt: createdAt,
    );
  }
}