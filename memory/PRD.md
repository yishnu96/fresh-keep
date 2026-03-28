# FreshKeep — Product Requirements Document

## Overview
FreshKeep is a mobile-first household pantry and grocery management app that helps users track what's in their kitchen, when items expire, and what needs to be bought next. Built for South Asian households with AI-powered image recognition (GPT-4o Vision), voice input (Whisper), and manual text entry.

## Tech Stack
- **Frontend**: React Native with Expo (SDK 54), expo-router, react-native-paper (M3)
- **Backend**: FastAPI (Python) on port 8001
- **Database**: MongoDB (motor async driver)
- **AI**: OpenAI GPT-4o Vision (image analysis), Whisper (voice transcription) via Emergent LLM key
- **Auth**: JWT email/password + Emergent Google OAuth

## Database Collections
1. **users** — user_id, name, email, dietary_preference, household_id, onboarding_complete, location
2. **households** — household_id, invite_code, members[], adults/children count, settings
3. **pantry_items** — item_id, household_id, name, quantity, unit, category, status, expiry_date, shelf_life_days, is_essential, master_item_id, added_by/finished_by
4. **shopping_list** — shop_id, household_id, name, quantity, is_checked, source (manual/auto_essential)
5. **activity_logs** — log_id, household_id, user_id, action, item_name, metadata
6. **master_grocery_items** — master_id, primary_name, alternative_names[], category, avg_shelf_life_days, common_units[], is_veg, added_by_count
7. **user_sessions** — session_token, user_id, expires_at

## Core Features (MVP)
- 3 item input modes: AI Image, Voice (Hinglish/Hindi/English), Manual Text
- 5-state lifecycle: Active → Expiring Soon → Expired → Finished → Discarded
- Percentage-based expiry warnings (75% = orange, 90% = red)
- Auto shelf-life computation from category defaults
- Shopping list with auto-add from finished essential items
- Multi-user household with invite codes
- Activity logging with attribution
- Master grocery database (builds organically from user inputs)
- M3 Material Design with #59C607 primary green

## API Endpoints
- Auth: POST /api/auth/register, /api/auth/login, GET /api/auth/session, /api/auth/me
- Onboarding: POST /api/onboarding
- Household: GET/POST/PUT /api/household, POST /api/household/join
- Pantry: GET/POST /api/pantry, PUT/DELETE /api/pantry/{id}, POST /api/pantry/{id}/finish, /discard
- Shopping: GET/POST /api/shopping, PUT/DELETE /api/shopping/{id}
- Logs: GET /api/logs
- Dashboard: GET /api/dashboard
- AI: POST /api/ai/analyze-image, POST /api/ai/transcribe
- Master Items: GET /api/master-items
