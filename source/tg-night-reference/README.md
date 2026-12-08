# TG Night · Apps Script worker

This is the Google Apps Script worker from a deployed personal workflow for extracting commitments from Telegram conversations. It reads messages from Google Sheets, creates bounded jobs for scheduled analysis, processes results using stable IDs and revisions, and reconciles task and calendar updates.

## What is included

- The worker, queue protocol, input batching, result validation, conflict handling and delivery adapters.
- Built-in shadow mode, which can stage and inspect proposed changes before enabling Jira and Calendar delivery.

The export uses placeholder spreadsheet IDs, tab IDs, Jira settings and calendar details. The Telegram bot, scheduled ChatGPT prompts and the live data stores are separate components. The project is a reference snapshot of the worker and requires those components and the expected tab layouts to run.

## Configuration map

`TG.ids` maps the source, buffer and registry spreadsheets and their numeric tab IDs. `TG.config` specifies the Jira and calendar targets, including the project, status types and custom fields. The outbound URL check must match the configured Jira hostname. Set `JIRA_EMAIL` and `JIRA_API_TOKEN` through private Apps Script properties if live Jira delivery is needed.

For a configured test workspace, use `MODE=SHADOW`, set the private `STATE_FOLDER_ID`, and create and verify a queue with `createNightQueue()` and `verifyNightShadow()` before enabling a timer. The published export passed a JavaScript syntax check. The live workflow was not rerun from this export.
