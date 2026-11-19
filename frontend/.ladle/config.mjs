export default {
    stories: 'src/**/*.stories.{ts,tsx}',
    port: 61000,
    previewPort: 61001,
    appendToHead: '<link rel="stylesheet" href="/src/index.css" />',
    provider: './src/foundation/design/StoryProvider',
};