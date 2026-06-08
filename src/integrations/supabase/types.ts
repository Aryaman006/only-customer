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
      deliveries: {
        Row: {
          amount: number | null
          assigned_rider_id: string | null
          assignment_pending: boolean
          created_at: string
          currency: string | null
          customer_id: string
          delivery_address: string
          delivery_latitude: number | null
          delivery_longitude: number | null
          id: string
          instructions: string | null
          paid_at: string | null
          parcel_type: string
          payment_id: string | null
          payment_status: string | null
          pickup_address: string
          pickup_latitude: number | null
          pickup_longitude: number | null
          pickup_otp_encrypted: string | null
          pickup_otp_expires: string | null
          pickup_otp_hash: string | null
          pickup_verified_at: string | null
          razorpay_order_id: string | null
          receiver_email: string | null
          receiver_name: string
          receiver_phone: string
          sender_name: string
          status: Database["public"]["Enums"]["delivery_status_enum"]
          tracking_id: string
          updated_at: string
          weight: number | null
        }
        Insert: {
          amount?: number | null
          assigned_rider_id?: string | null
          assignment_pending?: boolean
          created_at?: string
          currency?: string | null
          customer_id: string
          delivery_address: string
          delivery_latitude?: number | null
          delivery_longitude?: number | null
          id?: string
          instructions?: string | null
          paid_at?: string | null
          parcel_type: string
          payment_id?: string | null
          payment_status?: string | null
          pickup_address: string
          pickup_latitude?: number | null
          pickup_longitude?: number | null
          pickup_otp_encrypted?: string | null
          pickup_otp_expires?: string | null
          pickup_otp_hash?: string | null
          pickup_verified_at?: string | null
          razorpay_order_id?: string | null
          receiver_email?: string | null
          receiver_name: string
          receiver_phone: string
          sender_name: string
          status?: Database["public"]["Enums"]["delivery_status_enum"]
          tracking_id: string
          updated_at?: string
          weight?: number | null
        }
        Update: {
          amount?: number | null
          assigned_rider_id?: string | null
          assignment_pending?: boolean
          created_at?: string
          currency?: string | null
          customer_id?: string
          delivery_address?: string
          delivery_latitude?: number | null
          delivery_longitude?: number | null
          id?: string
          instructions?: string | null
          paid_at?: string | null
          parcel_type?: string
          payment_id?: string | null
          payment_status?: string | null
          pickup_address?: string
          pickup_latitude?: number | null
          pickup_longitude?: number | null
          pickup_otp_encrypted?: string | null
          pickup_otp_expires?: string | null
          pickup_otp_hash?: string | null
          pickup_verified_at?: string | null
          razorpay_order_id?: string | null
          receiver_email?: string | null
          receiver_name?: string
          receiver_phone?: string
          sender_name?: string
          status?: Database["public"]["Enums"]["delivery_status_enum"]
          tracking_id?: string
          updated_at?: string
          weight?: number | null
        }
        Relationships: []
      }
      rider_assignments: {
        Row: {
          assigned_at: string
          delivery_id: string
          id: string
          rider_id: string
          status: string
        }
        Insert: {
          assigned_at?: string
          delivery_id: string
          id?: string
          rider_id: string
          status?: string
        }
        Update: {
          assigned_at?: string
          delivery_id?: string
          id?: string
          rider_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_assignments_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_assignments_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["id"]
          },
        ]
      }
      riders: {
        Row: {
          approved: boolean
          approved_at: string | null
          approved_by: string | null
          avg_rating: number | null
          available: boolean
          city: string
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          id_doc_path: string | null
          is_active: boolean
          last_seen_at: string | null
          latitude: number | null
          license_doc_path: string | null
          longitude: number | null
          online: boolean
          phone: string
          profile_photo_path: string | null
          rejection_reason: string | null
          reviews_count: number
          status: string
          updated_at: string
          user_id: string | null
          vehicle_doc_path: string | null
          vehicle_type: string
        }
        Insert: {
          approved?: boolean
          approved_at?: string | null
          approved_by?: string | null
          avg_rating?: number | null
          available?: boolean
          city: string
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          id_doc_path?: string | null
          is_active?: boolean
          last_seen_at?: string | null
          latitude?: number | null
          license_doc_path?: string | null
          longitude?: number | null
          online?: boolean
          phone: string
          profile_photo_path?: string | null
          rejection_reason?: string | null
          reviews_count?: number
          status?: string
          updated_at?: string
          user_id?: string | null
          vehicle_doc_path?: string | null
          vehicle_type: string
        }
        Update: {
          approved?: boolean
          approved_at?: string | null
          approved_by?: string | null
          avg_rating?: number | null
          available?: boolean
          city?: string
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          id_doc_path?: string | null
          is_active?: boolean
          last_seen_at?: string | null
          latitude?: number | null
          license_doc_path?: string | null
          longitude?: number | null
          online?: boolean
          phone?: string
          profile_photo_path?: string | null
          rejection_reason?: string | null
          reviews_count?: number
          status?: string
          updated_at?: string
          user_id?: string | null
          vehicle_doc_path?: string | null
          vehicle_type?: string
        }
        Relationships: []
      }
      delivery_status: {
        Row: {
          delivery_id: string
          id: string
          status: Database["public"]["Enums"]["delivery_status_enum"]
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          delivery_id: string
          id?: string
          status: Database["public"]["Enums"]["delivery_status_enum"]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          delivery_id?: string
          id?: string
          status?: Database["public"]["Enums"]["delivery_status_enum"]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_status_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_verification_otps: {
        Row: {
          attempts: number
          created_at: string
          delivery_id: string
          expires_at: string
          id: string
          kind: string
          otp_hash: string
          verified_at: string | null
        }
        Insert: {
          attempts?: number
          created_at?: string
          delivery_id: string
          expires_at: string
          id?: string
          kind?: string
          otp_hash: string
          verified_at?: string | null
        }
        Update: {
          attempts?: number
          created_at?: string
          delivery_id?: string
          expires_at?: string
          id?: string
          kind?: string
          otp_hash?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_verification_otps_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
        ]
      }
      otp_codes: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
        }
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          id: string
          name?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      delivery_status_enum:
        | "Order Created"
        | "Pickup Assigned"
        | "Picked Up"
        | "In Transit"
        | "Out for Delivery"
        | "Delivered"
        | "Cancelled"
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
      delivery_status_enum: [
        "Order Created",
        "Pickup Assigned",
        "Picked Up",
        "In Transit",
        "Out for Delivery",
        "Delivered",
        "Cancelled",
      ],
    },
  },
} as const
