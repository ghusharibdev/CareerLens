class AppConstants {
  static const baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://localhost:3000',
  );
  static const maxResumeBytes = 5 * 1024 * 1024;
  static const maxJobDescriptionLength = 20000;
  static const maxQuestionLength = 4000;

  static const resumeEmbedEndpoint = '/api/resume/embed';
  static const matchEndpoint = '/api/match';
  static const chatEndpoint = '/api/chat';
}
