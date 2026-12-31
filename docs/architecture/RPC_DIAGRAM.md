# BodyQ — Full RPC Call Graph

> **Legend:** solid arrow = writes / calls, dotted arrow = reads

```mermaid
graph LR
  %% ── Callers ──────────────────────────────────────────
  subgraph Mobile["Mobile Frontend"]
    AuthCtx["AuthContext"]
    TodayCtx["TodayContext"]
    MilestoneCtx["MilestoneContext"]
    useIns["useInsights"]
    useNut["useNutrition"]
    WA["WorkoutActive"]
    MW["ManualWorkout"]
    EI["ExerciseInfo"]
    Prof["Profile"]
    DashSvc["dashboardService"]
    ReportSvc["reportService"]
    FoodScan["foodScannerApi"]
  end

  subgraph Web["Web Frontend"]
    useApp["useAppData"]
  end

  subgraph Edge["Edge Functions"]
    AIAssist["ai-assistant"]
    GenInsights["generate-user-insights"]
  end

  %% ── RPC Functions ───────────────────────────────────
  subgraph RPCs["Supabase RPCs"]
    record_user_visit
    increment_steps
    log_water_ml
    log_sleep_data
    get_insights_data
    get_user_ai_history
    award_xp
    check_achievements
    get_user_level_info
    get_all_achievements
    get_user_memory
    add_user_memory
    delete_user_memory
    get_pending_yara_events
    consume_yara_events
    get_user_full_activity_summary
    get_user_nutrition_summary
    get_user_workout_summary
    get_user_body_metrics_history
    award_achievement
    sum_active_mrr
    sum_active_mrr_before
  end

  subgraph Missing["Missing RPCs"]
    sync_step_total
    get_daily_dashboard_v5
    check_milestone_unlocks
    claim_milestone
    search_foods
    increment_xp
  end

  %% ── Tables ──────────────────────────────────────────
  subgraph Tables["Database Tables"]
    profiles
    daily_activity
    workout_sessions
    workout_exercises
    food_logs
    foods
    calorie_targets
    body_metrics
    ai_insights
    achievements
    xp_log
    user_memory
    yara_events
    subscriptions
  end

  %% ── Caller to RPC edges ────────────────────────────
  AuthCtx --> record_user_visit
  TodayCtx --> sync_step_total
  TodayCtx --> increment_steps
  TodayCtx --> log_water_ml
  TodayCtx --> log_sleep_data
  MilestoneCtx --> check_milestone_unlocks
  MilestoneCtx --> claim_milestone
  useIns --> get_insights_data
  useIns --> get_user_ai_history
  useNut --> award_xp
  useNut --> check_achievements
  WA --> award_xp
  WA --> check_achievements
  MW --> award_xp
  MW --> check_achievements
  EI --> award_xp
  EI --> check_achievements
  Prof --> get_user_level_info
  Prof --> get_all_achievements
  DashSvc --> get_daily_dashboard_v5
  ReportSvc --> get_insights_data
  FoodScan --> search_foods
  useApp --> get_daily_dashboard_v5
  AIAssist --> increment_xp
  AIAssist --> delete_user_memory
  AIAssist --> get_user_memory
  AIAssist --> add_user_memory
  AIAssist --> get_pending_yara_events
  AIAssist --> consume_yara_events
  GenInsights --> get_insights_data

  %% ── RPC to Table edges (dotted = reads, solid = writes) ──
  record_user_visit -.-> profiles
  record_user_visit --> profiles
  record_user_visit --> daily_activity

  increment_steps -.-> daily_activity
  increment_steps --> daily_activity
  increment_steps --> award_achievement

  log_water_ml -.-> daily_activity
  log_water_ml --> daily_activity

  log_sleep_data -.-> daily_activity
  log_sleep_data --> daily_activity

  get_insights_data -.-> workout_sessions
  get_insights_data -.-> food_logs
  get_insights_data -.-> foods
  get_insights_data -.-> daily_activity
  get_insights_data -.-> body_metrics
  get_insights_data -.-> ai_insights

  get_user_ai_history -.-> ai_insights

  award_xp -.-> profiles
  award_xp --> profiles
  award_xp --> xp_log

  check_achievements -.-> achievements
  check_achievements -.-> workout_sessions
  check_achievements -.-> daily_activity
  check_achievements -.-> food_logs
  check_achievements -.-> body_metrics
  check_achievements -.-> profiles
  check_achievements --> achievements
  check_achievements --> xp_log

  get_user_level_info -.-> profiles
  get_all_achievements -.-> achievements

  award_achievement -.-> achievements
  award_achievement --> achievements
  award_achievement --> xp_log

  get_user_memory -.-> user_memory
  add_user_memory --> user_memory
  delete_user_memory --> user_memory

  get_pending_yara_events -.-> yara_events
  consume_yara_events --> yara_events

  get_user_full_activity_summary -.-> daily_activity
  get_user_nutrition_summary -.-> food_logs
  get_user_nutrition_summary -.-> foods
  get_user_nutrition_summary -.-> calorie_targets
  get_user_workout_summary -.-> workout_sessions
  get_user_workout_summary -.-> workout_exercises
  get_user_body_metrics_history -.-> body_metrics

  sum_active_mrr -.-> subscriptions
  sum_active_mrr_before -.-> subscriptions
```

---

# RPCs by Domain

```mermaid
graph TB
  subgraph Activity["Activity Tracking"]
    increment_steps["increment_steps\n(p_user_id, p_steps, p_date) -> jsonb"]
    log_water_ml["log_water_ml\n(p_user_id, p_delta, p_date) -> integer"]
    log_sleep_data["log_sleep_data\n(p_user_id, p_hours, p_quality, p_date) -> void"]
    record_user_visit["record_user_visit\n(p_user_id) -> json"]
  end

  subgraph XP["XP and Achievements"]
    award_xp["award_xp\n(p_user_id, p_amount, p_source, p_description) -> json"]
    check_achievements["check_achievements\n(p_user_id) -> json"]
    get_user_level_info["get_user_level_info\n(p_user_id) -> json"]
    get_all_achievements["get_all_achievements\n(p_user_id) -> json"]
    award_achievement["award_achievement\n(p_user_id, p_achievement_id) -> void"]
    get_xp_for_level["get_xp_for_level\n(p_level) -> integer"]
  end

  subgraph Insights["Insights and Analytics"]
    get_insights_data["get_insights_data\n(p_user_id, p_period) -> json"]
    get_user_ai_history["get_user_ai_history\n(p_user_id) -> TABLE"]
    get_user_full_activity_summary["get_user_full_activity_summary\n(p_user_id) -> json"]
    get_user_nutrition_summary["get_user_nutrition_summary\n(p_user_id) -> json"]
    get_user_workout_summary["get_user_workout_summary\n(p_user_id) -> TABLE"]
    get_user_body_metrics_history["get_user_body_metrics_history\n(p_user_id) -> TABLE"]
  end

  subgraph Yara["Yara AI"]
    get_user_memory["get_user_memory\n(p_user_id, p_limit) -> json"]
    add_user_memory["add_user_memory\n(p_user_id, p_category, p_fact) -> uuid"]
    delete_user_memory["delete_user_memory\n(p_user_id, p_id) -> void"]
    get_pending_yara_events["get_pending_yara_events\n(p_user_id, p_limit) -> TABLE"]
    consume_yara_events["consume_yara_events\n(p_user_id, p_ids) -> integer"]
  end

  subgraph Admin["Admin Analytics"]
    sum_active_mrr["sum_active_mrr\n() -> TABLE(total)"]
    sum_active_mrr_before["sum_active_mrr_before\n(p_before) -> TABLE(total)"]
  end

  subgraph MissingRPCs["Called but Not Defined"]
    sync_step_total["sync_step_total !!"]
    get_daily_dashboard_v5["get_daily_dashboard_v5 !!"]
    check_milestone_unlocks["check_milestone_unlocks !!"]
    claim_milestone["claim_milestone !!"]
    search_foods["search_foods !!"]
    increment_xp["increment_xp !!"]
  end

  %% internal RPC-to-RPC calls
  increment_steps -->|"calls"| award_achievement
  award_achievement -->|"calls"| award_xp
  check_achievements -->|"calls"| award_xp
```
