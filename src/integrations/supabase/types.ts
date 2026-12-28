export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      atlas_memories: {
        Row: {
          content: string
          created_at: string
          id: string
          importance: number
          kind: string
          last_used_at: string | null
          roadmap_id: string | null
          source: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          importance?: number
          kind: string
          last_used_at?: string | null
          roadmap_id?: string | null
          source?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          importance?: number
          kind?: string
          last_used_at?: string | null
          roadmap_id?: string | null
          source?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "atlas_memories_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          roadmap_id: string
          role: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          roadmap_id: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          roadmap_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_tasks: {
        Row: {
          completed_at: string | null
          created_at: string
          due_date: string
          estimated_minutes: number
          id: string
          position: number
          priority: number
          roadmap_id: string | null
          status: Database["public"]["Enums"]["task_status"]
          title: string
          topic_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          due_date?: string
          estimated_minutes?: number
          id?: string
          position?: number
          priority?: number
          roadmap_id?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          topic_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          due_date?: string
          estimated_minutes?: number
          id?: string
          position?: number
          priority?: number
          roadmap_id?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          topic_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_tasks_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      donations: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          donor_email: string | null
          donor_name: string | null
          environment: string
          id: string
          message: string | null
          status: string
          stripe_session_id: string
        }
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          donor_email?: string | null
          donor_name?: string | null
          environment?: string
          id?: string
          message?: string | null
          status?: string
          stripe_session_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          donor_email?: string | null
          donor_name?: string | null
          environment?: string
          id?: string
          message?: string | null
          status?: string
          stripe_session_id?: string
        }
        Relationships: []
      }
      exam_targets: {
        Row: {
          created_at: string
          exam_date: string
          id: string
          name: string
          notes: string | null
          roadmap_id: string | null
          target_score: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          exam_date: string
          id?: string
          name: string
          notes?: string | null
          roadmap_id?: string | null
          target_score?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          exam_date?: string
          id?: string
          name?: string
          notes?: string | null
          roadmap_id?: string | null
          target_score?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_targets_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_events: {
        Row: {
          atlas_questions: number | null
          away_events: Json | null
          completed: boolean | null
          created_at: string
          doc_estimated_seconds: number | null
          doc_scroll_pct: number | null
          duration_seconds: number
          ended_at: string | null
          id: string
          pause_count: number | null
          resource_kind: string
          resource_title: string | null
          resource_url: string
          rewind_count: number | null
          roadmap_id: string | null
          seek_events: Json | null
          started_at: string
          topic_id: string | null
          updated_at: string
          user_id: string
          video_pct: number | null
          video_total_seconds: number | null
          video_unique_seconds: number | null
        }
        Insert: {
          atlas_questions?: number | null
          away_events?: Json | null
          completed?: boolean | null
          created_at?: string
          doc_estimated_seconds?: number | null
          doc_scroll_pct?: number | null
          duration_seconds?: number
          ended_at?: string | null
          id?: string
          pause_count?: number | null
          resource_kind: string
          resource_title?: string | null
          resource_url: string
          rewind_count?: number | null
          roadmap_id?: string | null
          seek_events?: Json | null
          started_at?: string
          topic_id?: string | null
          updated_at?: string
          user_id: string
          video_pct?: number | null
          video_total_seconds?: number | null
          video_unique_seconds?: number | null
        }
        Update: {
          atlas_questions?: number | null
          away_events?: Json | null
          completed?: boolean | null
          created_at?: string
          doc_estimated_seconds?: number | null
          doc_scroll_pct?: number | null
          duration_seconds?: number
          ended_at?: string | null
          id?: string
          pause_count?: number | null
          resource_kind?: string
          resource_title?: string | null
          resource_url?: string
          rewind_count?: number | null
          roadmap_id?: string | null
          seek_events?: Json | null
          started_at?: string
          topic_id?: string | null
          updated_at?: string
          user_id?: string
          video_pct?: number | null
          video_total_seconds?: number | null
          video_unique_seconds?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_events_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      link_verifications: {
        Row: {
          checked_at: string
          final_url: string | null
          ok: boolean
          reason: string | null
          url: string
        }
        Insert: {
          checked_at?: string
          final_url?: string | null
          ok: boolean
          reason?: string | null
          url: string
        }
        Update: {
          checked_at?: string
          final_url?: string | null
          ok?: boolean
          reason?: string | null
          url?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
        }
        Relationships: []
      }
      resource_cache: {
        Row: {
          content: string
          created_at: string
          fetch_source: string
          fetched_at: string
          id: string
          title: string | null
          updated_at: string
          url: string
        }
        Insert: {
          content: string
          created_at?: string
          fetch_source?: string
          fetched_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          content?: string
          created_at?: string
          fetch_source?: string
          fetched_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      resource_clicks: {
        Row: {
          clicked_at: string
          host: string
          id: string
          kind: string
          label: string | null
          roadmap_id: string | null
          tone: string | null
          topic_id: string | null
          topic_title: string | null
          url: string
          user_id: string
        }
        Insert: {
          clicked_at?: string
          host: string
          id?: string
          kind: string
          label?: string | null
          roadmap_id?: string | null
          tone?: string | null
          topic_id?: string | null
          topic_title?: string | null
          url: string
          user_id: string
        }
        Update: {
          clicked_at?: string
          host?: string
          id?: string
          kind?: string
          label?: string | null
          roadmap_id?: string | null
          tone?: string | null
          topic_id?: string | null
          topic_title?: string | null
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      quiz_attempts: {
        Row: {
          answers: Json
          attempted_at: string
          correct_count: number
          id: string
          question_count: number
          questions: Json
          quiz_title: string
          roadmap_id: string
          score_percent: number
          user_id: string
        }
        Insert: {
          answers: Json
          attempted_at?: string
          correct_count: number
          id?: string
          question_count: number
          questions: Json
          quiz_title: string
          roadmap_id: string
          score_percent: number
          user_id: string
        }
        Update: {
          answers?: Json
          attempted_at?: string
          correct_count?: number
          id?: string
          question_count?: number
          questions?: Json
          quiz_title?: string
          roadmap_id?: string
          score_percent?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_roadmap_owner_fkey"
            columns: ["roadmap_id", "user_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      review_items: {
        Row: {
          created_at: string
          due_date: string
          ease: number
          id: string
          interval_days: number
          lapses: number
          last_reviewed_at: string | null
          roadmap_id: string | null
          topic_id: string
          topic_title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          due_date?: string
          ease?: number
          id?: string
          interval_days?: number
          lapses?: number
          last_reviewed_at?: string | null
          roadmap_id?: string | null
          topic_id: string
          topic_title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          due_date?: string
          ease?: number
          id?: string
          interval_days?: number
          lapses?: number
          last_reviewed_at?: string | null
          roadmap_id?: string | null
          topic_id?: string
          topic_title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_items_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      generation_jobs: {
        Row: {
          attempt_count: number
          completed_at: string | null
          created_at: string
          error_category: string | null
          generation_type: string
          id: string
          input_tokens: number | null
          model: string | null
          output_tokens: number | null
          provider: string | null
          roadmap_id: string
          status: string
          topic_id: string
          user_id: string
        }
        Insert: {
          attempt_count?: number
          completed_at?: string | null
          created_at?: string
          error_category?: string | null
          generation_type: string
          id?: string
          input_tokens?: number | null
          model?: string | null
          output_tokens?: number | null
          provider?: string | null
          roadmap_id: string
          status?: string
          topic_id: string
          user_id: string
        }
        Update: {
          attempt_count?: number
          completed_at?: string | null
          created_at?: string
          error_category?: string | null
          generation_type?: string
          id?: string
          input_tokens?: number | null
          model?: string | null
          output_tokens?: number | null
          provider?: string | null
          roadmap_id?: string
          status?: string
          topic_id?: string
          user_id?: string
        }
        Relationships: []
      }
      roadmap_documents: {
        Row: {
          content_version: number
          created_at: string
          document_content: string
          generation_status: string
          id: string
          language: string
          pdf_storage_path: string | null
          roadmap_id: string
          title: string
          topic_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content_version?: number
          created_at?: string
          document_content: string
          generation_status?: string
          id?: string
          language?: string
          pdf_storage_path?: string | null
          roadmap_id: string
          title: string
          topic_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content_version?: number
          created_at?: string
          document_content?: string
          generation_status?: string
          id?: string
          language?: string
          pdf_storage_path?: string | null
          roadmap_id?: string
          title?: string
          topic_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      roadmap_resources: {
        Row: {
          created_at: string
          description: string | null
          duration: string | null
          id: string
          language: string | null
          roadmap_id: string
          resource_type: string
          source: string | null
          title: string
          topic_id: string
          url: string
          user_id: string
          verification_status: string
          verified_at: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          duration?: string | null
          id?: string
          language?: string | null
          roadmap_id: string
          resource_type: string
          source?: string | null
          title: string
          topic_id: string
          url: string
          user_id: string
          verification_status?: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          duration?: string | null
          id?: string
          language?: string | null
          roadmap_id?: string
          resource_type?: string
          source?: string | null
          title?: string
          topic_id?: string
          url?: string
          user_id?: string
          verification_status?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      roadmaps: {
        Row: {
          created_at: string
          id: string
          input: Json
          is_public: boolean
          mode: string
          plan: Json
          progress: Json
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          input?: Json
          is_public?: boolean
          mode: string
          plan?: Json
          progress?: Json
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          input?: Json
          is_public?: boolean
          mode?: string
          plan?: Json
          progress?: Json
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      study_sessions: {
        Row: {
          created_at: string
          duration_seconds: number
          id: string
          kind: Database["public"]["Enums"]["session_kind"]
          roadmap_id: string | null
          source: Database["public"]["Enums"]["session_source"]
          started_at: string
          topic_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          duration_seconds: number
          id?: string
          kind?: Database["public"]["Enums"]["session_kind"]
          roadmap_id?: string | null
          source?: Database["public"]["Enums"]["session_source"]
          started_at?: string
          topic_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number
          id?: string
          kind?: Database["public"]["Enums"]["session_kind"]
          roadmap_id?: string | null
          source?: Database["public"]["Enums"]["session_source"]
          started_at?: string
          topic_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_sessions_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      textbook_resource_cache: {
        Row: {
          cache_key: string
          created_at: string
          docs: Json | null
          fetched_at: string
          id: string
          updated_at: string
        }
        Insert: {
          cache_key: string
          created_at?: string
          docs?: Json | null
          fetched_at?: string
          id?: string
          updated_at?: string
        }
        Update: {
          cache_key?: string
          created_at?: string
          docs?: Json | null
          fetched_at?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      topic_resource_cache: {
        Row: {
          cache_key: string
          created_at: string
          docs: Json | null
          fetched_at: string
          id: string
          updated_at: string
          youtube: Json | null
        }
        Insert: {
          cache_key: string
          created_at?: string
          docs?: Json | null
          fetched_at?: string
          id?: string
          updated_at?: string
          youtube?: Json | null
        }
        Update: {
          cache_key?: string
          created_at?: string
          docs?: Json | null
          fetched_at?: string
          id?: string
          updated_at?: string
          youtube?: Json | null
        }
        Relationships: []
      }
      user_stats: {
        Row: {
          current_streak: number
          last_active_date: string | null
          level: number
          longest_streak: number
          updated_at: string
          user_id: string
          xp_total: number
        }
        Insert: {
          current_streak?: number
          last_active_date?: string | null
          level?: number
          longest_streak?: number
          updated_at?: string
          user_id: string
          xp_total?: number
        }
        Update: {
          current_streak?: number
          last_active_date?: string | null
          level?: number
          longest_streak?: number
          updated_at?: string
          user_id?: string
          xp_total?: number
        }
        Relationships: []
      }
      xp_events: {
        Row: {
          amount: number
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["xp_kind"]
          meta: Json
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["xp_kind"]
          meta?: Json
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["xp_kind"]
          meta?: Json
          user_id?: string
        }
        Relationships: []
      }
      youtube_meta_cache: {
        Row: {
          duration_seconds: number
          fetched_at: string
          title: string | null
          video_id: string
        }
        Insert: {
          duration_seconds: number
          fetched_at?: string
          title?: string | null
          video_id: string
        }
        Update: {
          duration_seconds?: number
          fetched_at?: string
          title?: string | null
          video_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_roadmap_generation_job: {
        Args: {
          p_generation_type: string
          p_roadmap_id: string
          p_topic_id: string
          p_user_id: string
        }
        Returns: boolean
      }
      award_xp: {
        Args: {
          _amount: number
          _kind: Database["public"]["Enums"]["xp_kind"]
          _meta?: Json
          _user_id: string
        }
        Returns: {
          current_streak: number
          last_active_date: string | null
          level: number
          longest_streak: number
          updated_at: string
          user_id: string
          xp_total: number
        }
        SetofOptions: {
          from: "*"
          to: "user_stats"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      donation_stats: { Args: never; Returns: Json }
      landing_stats: { Args: never; Returns: Json }
    }
    Enums: {
      session_kind: "focus" | "review" | "quiz"
      session_source: "pomodoro" | "manual" | "auto"
      task_status: "pending" | "done" | "skipped"
      xp_kind:
        | "topic_done"
        | "streak"
        | "quiz"
        | "session"
        | "task_done"
        | "review_done"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      session_kind: ["focus", "review", "quiz"],
      session_source: ["pomodoro", "manual", "auto"],
      task_status: ["pending", "done", "skipped"],
      xp_kind: [
        "topic_done",
        "streak",
        "quiz",
        "session",
        "task_done",
        "review_done",
      ],
    },
  },
} as const
