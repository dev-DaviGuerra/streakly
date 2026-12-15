import sonarjs from 'eslint-plugin-sonarjs';

export default [{ files: ['backend/**/*.js'], ...sonarjs.configs.recommended }];
