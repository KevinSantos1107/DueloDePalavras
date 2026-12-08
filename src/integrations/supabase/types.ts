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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      guesses: {
        Row: {
          created_at: string
          feedback: NonNullable<Json>
          guess: string
          id: string
          room_id: string
          solved_now: NonNullable<Json>
          turn_no: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feedback: NonNullable<Json>
          guess: string
          id?: string
          room_id: string
          solved_now?: NonNullable<Json>
          turn_no: number
          user_id: string
        }
        Update: {
          created_at?: string
          feedback?: NonNullable<Json>
          guess?: string
          id?: string
          room_id?: string
          solved_now?: NonNullable<Json>
          turn_no?: number
          user_id?: string
        }
        Relationships: []
      }
      match_history: {
        Row: {
          created_at: string
          id: string
          mode: string
          opponent_id: string | null
          points_delta: number
          result: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mode: string
          opponent_id?: string | null
          points_delta: number
          result: string
          room_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mode?: string
          opponent_id?: string | null
          points_delta?: number
          result?: string
          room_id?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          losses: number
          nickname: string
          points: number
          wins: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          losses?: number
          nickname: string
          points?: number
          wins?: number
        }
        Update: {
          created_at?: string
          id?: string
          losses?: number
          nickname?: string
          points?: number
          wins?: number
        }
        Relationships: []
      }
      queue: {
        Row: {
          heartbeat: string
          joined_at: string
          matched_room: string | null
          mode: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          heartbeat?: string
          joined_at?: string
          matched_room?: string | null
          mode: string
          user_id: string
        }
        Update: {
          heartbeat?: string
          joined_at?: string
          matched_room?: string | null
          mode?: string
          user_id?: string
        }
        Relationships: []
      }
      rooms: {
        Row: {
          code: string | null
          created_at: string
          current_turn: string | null
          id: string
          last_activity: string
          mode: string
          p1_ready: boolean
          p1_rematch: boolean
          p1_solved: number[]
          p1_words_display: string[] | null
          p2_ready: boolean
          p2_rematch: boolean
          p2_solved: number[]
          p2_words_display: string[] | null
          player1: string
          player2: string | null
          points_loss: number | null
          points_win: number | null
          rematch_room: string | null
          status: string
          win_reason: string | null
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          current_turn?: string | null
          id?: string
          last_activity?: string
          mode: string
          p1_ready?: boolean
          p1_rematch?: boolean
          p1_solved?: number[]
          p1_words_display?: string[] | null
          p2_ready?: boolean
          p2_rematch?: boolean
          p2_solved?: number[]
          p2_words_display?: string[] | null
          player1: string
          player2?: string | null
          points_loss?: number | null
          points_win?: number | null
          rematch_room?: string | null
          status?: string
          win_reason?: string | null
          winner?: string | null
        }
        Update: {
          code?: string | null
          created_at?: string
          current_turn?: string | null
          id?: string
          last_activity?: string
          mode?: string
          p1_ready?: boolean
          p1_rematch?: boolean
          p1_solved?: number[]
          p1_words_display?: string[] | null
          p2_ready?: boolean
          p2_rematch?: boolean
          p2_solved?: number[]
          p2_words_display?: string[] | null
          player1?: string
          player2?: string | null
          points_loss?: number | null
          points_win?: number | null
          rematch_room?: string | null
          status?: string
          win_reason?: string | null
          winner?: string | null
        }
        Relationships: []
      }
      secrets: {
        Row: {
          displays: string[]
          room_id: string
          user_id: string
          words: string[]
        }
        ComputedFields: never
        Insert: {
          displays: string[]
          room_id: string
          user_id: string
          words: string[]
        }
        Update: {
          displays?: string[]
          room_id?: string
          user_id?: string
          words?: string[]
        }
        Relationships: []
      }
      words: {
        Row: {
          display: string
          word: string
        }
        ComputedFields: never
        Insert: {
          display: string
          word: string
        }
        Update: {
          display?: string
          word?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_word: { Args: { w: string }; Returns: boolean }
      claim_timeout: { Args: { p_room: string }; Returns: boolean }
      create_private_room: { Args: { p_mode: string }; Returns: string }
      evaluate_guess: { Args: { g: string; s: string }; Returns: string[] }
      finish_room: {
        Args: { r_id: string; reason: string; winner_id: string }
        Returns: undefined
      }
      forfeit: { Args: { p_room: string }; Returns: undefined }
      join_private_room: { Args: { p_code: string }; Returns: string }
      leaderboard: {
        Args: { p_limit?: number }
        Returns: {
          id: string
          losses: number
          nickname: string
          points: number
          wins: number
        }[]
      }
      leave_queue: { Args: Record<PropertyKey, never>; Returns: undefined }
      matchmake: { Args: { p_mode: string }; Returns: string }
      mode_size: { Args: { m: string }; Returns: number }
      normalize_word: { Args: { w: string }; Returns: string }
      queue_count: { Args: { p_mode: string }; Returns: number }
      request_rematch: { Args: { p_room: string }; Returns: string }
      set_words: {
        Args: { p_room: string; p_words: string[] }
        Returns: undefined
      }
      submit_guess: {
        Args: { p_guess: string; p_room: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
