#!/usr/bin/env bash
set -euo pipefail
[[ "$GITHUB_SHA" =~ ^[0-9a-f]{40}$ ]] || exit 1
for attempt in {1..60}; do
  latest=$(aws codepipeline list-pipeline-executions     --pipeline-name sssok-prod-frontend-pipeline --max-items 1 --output json |
    jq -c '.pipelineExecutionSummaries[0]')
  revision=$(jq -r '.sourceRevisions[]? | select(.actionName == "Source") | .revisionId' <<< "$latest")
  if [[ "$revision" == "$GITHUB_SHA" ]]; then
    status=$(jq -r '.status' <<< "$latest")
    case "$status" in
      Succeeded) echo "Web deployment confirmed for $GITHUB_SHA"; exit 0 ;;
      InProgress) ;;
      *) echo "::error::Web deployment ended with $status"; exit 1 ;;
    esac
  fi
  sleep 10
done
echo "::error::No successful current web deployment for $GITHUB_SHA"
exit 1
