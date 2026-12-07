#!/bin/sh
set -eu

cat > /usr/share/nginx/html/config.js <<EOF
window.__DOCFLOW_CONFIG__ = {
  identityApiUrl: "${IDENTITY_API_URL:-}",
  documentsApiUrl: "${DOCUMENTS_API_URL:-}",
  workflowApiUrl: "${WORKFLOW_API_URL:-}",
  subscriptionsApiUrl: "${SUBSCRIPTIONS_API_URL:-http://127.0.0.1:5197}"
};
EOF
