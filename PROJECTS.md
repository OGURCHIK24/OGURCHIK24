# Projects

## Products and automation

### TG Night

A personal task tracker that collects Telegram conversations, extracts commitments and meetings, and syncs them with Jira and Google Calendar. Google Apps Script and Sheets manage the queue and state, while scheduled ChatGPT runs handle extraction and audit.

**Stack** · Telegram Bot API, Apps Script, Google Sheets, ChatGPT, Jira, Google Calendar

[Apps Script worker](source/tg-night-reference/README.md)

### MusicClub Vote

A Telegram Mini App that lets club members choose one of four visual options in each of six rounds. A Cloudflare Worker serves the app and processes submissions, with D1 storing votes for results and CSV export.

**Stack** · JavaScript, Telegram Mini Apps, Cloudflare Workers, D1

### Exam Practice Platform

ЦУчимся brings flashcards, timed tests, checked exercises, and an AI tutor into one study flow. The platform reached 500+ regular users. I led the 10-person team and coordinated development, learning materials, and communication with the university.

**Stack** · React, Expo, TypeScript, Python, FastAPI, PostgreSQL, Docker

[Read the case study](cases/exam-practice-platform/README.md)

### CU LMS for dot

A ChatGPT integration for Central University’s LMS and Time messenger using MCP. The connected app was used to read course data and send a Time message. The availability of other operations depends on the gateway.

**Stack** · MCP, ChatGPT app integration, CU LMS, Time

### Music Requests

A web app for event attendees to suggest tracks, leave comments, and view existing requests. Track search uses iTunes and MusicBrainz, while Google Sheets and Apps Script store requests and prevent duplicates.

**Stack** · JavaScript, Google Apps Script, Google Sheets, iTunes Search API, MusicBrainz

### DJ Presentation

A nine-slide browser presentation for a DJ workshop, with fullscreen controls, preloaded images, and custom transitions. The opening sequence uses a particle animation.

**Stack** · HTML, CSS, JavaScript

## Software and machine learning

### Document OCR

An experimental OCR pipeline that segments characters from page images, arranges them into lines, and classifies them with ResNet‑18. One fine-tuned configuration reached 97.23% character-classification accuracy on deliberately noised validation folds.

**Stack** · Python, OpenCV, PyTorch, ResNet‑18

[Notebook and setup](source/document-ocr/README.md)

### Yandex Alice Skills

Hackathon work on Python backends for voice skills for Yandex Alice, including fuzzy matching with Damerau–Levenshtein distance. I placed in two Yandex skills hackathons.

**Stack** · Python, Flask, Requests, PostgreSQL

**[Danetki](cases/danetki/README.md)** · An early Python/Flask implementation of a voice riddle game for Alice. The available archive is a legacy revision.

### Habit Tracker

A FastAPI web app for recording habits and viewing statistics. The coursework covers a REST API, HTML views, daily check-ins, validation, and centralized exception handling.

**Stack** · Python, FastAPI, HTML, CSS, JavaScript

### Smart Handbook

A Wikipedia API client and a Telegram bot built on top of it. The bot uses inline buttons to switch between brief and detailed article views and keeps the selected view in its chat state.

**Stack** · Python, Wikipedia API, Telegram Bot API

## Data and analytics

### PIK Financial Analysis

An Excel investment model for PIK’s Plekhanova 11 residential development. The team compared similar projects, forecast cash flows, and tested how property prices and mortgage rates change the investment case.

**Format** · Team financial modelling case study

[Read the case study](cases/pik-financial-analysis/README.md)

### Export Market Analysis

Course research on export markets. Related work explored Russian crustacean exports (HS 0306), Brent prices, and USD/RUB with time-series diagnostics and modelling.

**Stack** · Python, econometrics, LaTeX

### Statistics Casebook

Four Colab cases from an introductory statistics course: Gold Vein, No Holds Barred, Admission Threshold, and Gold Vein II. Each submitted case received 10/10.

**Stack** · Python, Google Colab

### Market Prices and Trades

The submitted second part of a finance case based on market prices and trades from April 2026. It includes a Python backtest, volatility and Sharpe-ratio calculations, and analysis of trading signals.

**Format** · Finance case study and reproducible analysis

### Business Analytics Bootcamp

A team case study using orders and conversion data. In a six-hour sprint, the team researched the market, ran a survey, and developed an MVP concept. The final presentation received 9.5/10.

**Format** · Team analytics case study
