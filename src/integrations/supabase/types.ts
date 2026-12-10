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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      ai_actions: {
        Row: {
          action: string
          arguments_json: Json | null
          business_id: string
          conversation_id: string | null
          created_at: string
          error: string | null
          id: string
          result_json: Json | null
          success: boolean
        }
        ComputedFields: never
        Insert: {
          action: string
          arguments_json?: Json | null
          business_id: string
          conversation_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          result_json?: Json | null
          success?: boolean
        }
        Update: {
          action?: string
          arguments_json?: Json | null
          business_id?: string
          conversation_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          result_json?: Json | null
          success?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "ai_actions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_actions_conversation_business_fk"
            columns: ["conversation_id", "business_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "ai_actions_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          business_id: string
          created_at: string
          customer_id: string | null
          ends_at: string
          id: string
          notes: string | null
          service_id: string | null
          source: string
          staff_id: string | null
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          customer_id?: string | null
          ends_at: string
          id?: string
          notes?: string | null
          service_id?: string | null
          source?: string
          staff_id?: string | null
          starts_at: string
          status?: Database["public"]["Enums"]["appointment_status"]
        }
        Update: {
          business_id?: string
          created_at?: string
          customer_id?: string | null
          ends_at?: string
          id?: string
          notes?: string | null
          service_id?: string | null
          source?: string
          staff_id?: string | null
          starts_at?: string
          status?: Database["public"]["Enums"]["appointment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "appointments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_customer_business_fk"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "appointments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_service_business_fk"
            columns: ["service_id", "business_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_staff_business_fk"
            columns: ["staff_id", "business_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "appointments_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          business_id: string
          created_at: string
          id: string
          metadata_json: NonNullable<Json>
          resource_id: string | null
          resource_type: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          business_id: string
          created_at?: string
          id?: string
          metadata_json?: NonNullable<Json>
          resource_id?: string | null
          resource_type?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          business_id?: string
          created_at?: string
          id?: string
          metadata_json?: NonNullable<Json>
          resource_id?: string | null
          resource_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_members: {
        Row: {
          business_id: string
          created_at: string
          id: string
          role: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_members_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_settings: {
        Row: {
          agent_custom_instructions: string | null
          agent_enabled: boolean
          ai_name: string
          ai_tone: string
          audio_understanding_enabled: boolean
          autonomous_cancellation_enabled: boolean
          autonomous_scheduling_enabled: boolean
          business_hours: NonNullable<Json>
          business_id: string
          cancellation_policy: string | null
          created_at: string
          discount_policy: string | null
          forbidden_claims: string | null
          handoff_rules: string | null
          human_handoff_enabled: boolean
          image_understanding_enabled: boolean
          opening_message: string | null
        }
        ComputedFields: never
        Insert: {
          agent_custom_instructions?: string | null
          agent_enabled?: boolean
          ai_name?: string
          ai_tone?: string
          audio_understanding_enabled?: boolean
          autonomous_cancellation_enabled?: boolean
          autonomous_scheduling_enabled?: boolean
          business_hours?: NonNullable<Json>
          business_id: string
          cancellation_policy?: string | null
          created_at?: string
          discount_policy?: string | null
          forbidden_claims?: string | null
          handoff_rules?: string | null
          human_handoff_enabled?: boolean
          image_understanding_enabled?: boolean
          opening_message?: string | null
        }
        Update: {
          agent_custom_instructions?: string | null
          agent_enabled?: boolean
          ai_name?: string
          ai_tone?: string
          audio_understanding_enabled?: boolean
          autonomous_cancellation_enabled?: boolean
          autonomous_scheduling_enabled?: boolean
          business_hours?: NonNullable<Json>
          business_id?: string
          cancellation_policy?: string | null
          created_at?: string
          discount_policy?: string | null
          forbidden_claims?: string | null
          handoff_rules?: string | null
          human_handoff_enabled?: boolean
          image_understanding_enabled?: boolean
          opening_message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          city: string | null
          created_at: string
          description: string | null
          email: string | null
          id: string
          name: string
          onboarding_completed: boolean
          onboarding_step: number
          phone: string | null
          segment: string | null
          slug: string
          status: string
          timezone: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          id?: string
          name: string
          onboarding_completed?: boolean
          onboarding_step?: number
          phone?: string | null
          segment?: string | null
          slug: string
          status?: string
          timezone?: string
        }
        Update: {
          city?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          id?: string
          name?: string
          onboarding_completed?: boolean
          onboarding_step?: number
          phone?: string | null
          segment?: string | null
          slug?: string
          status?: string
          timezone?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          business_id: string
          channel: string
          created_at: string
          customer_id: string | null
          human_handoff: boolean
          id: string
          status: Database["public"]["Enums"]["conversation_status"]
        }
        ComputedFields: never
        Insert: {
          business_id: string
          channel?: string
          created_at?: string
          customer_id?: string | null
          human_handoff?: boolean
          id?: string
          status?: Database["public"]["Enums"]["conversation_status"]
        }
        Update: {
          business_id?: string
          channel?: string
          created_at?: string
          customer_id?: string | null
          human_handoff?: boolean
          id?: string
          status?: Database["public"]["Enums"]["conversation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "conversations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_customer_business_fk"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "conversations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          business_id: string
          created_at: string
          email: string | null
          id: string
          instagram_handle: string | null
          name: string
          notes: string | null
          phone: string | null
          referred_by_customer_id: string | null
          source: string
          tags_json: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          email?: string | null
          id?: string
          instagram_handle?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          referred_by_customer_id?: string | null
          source?: string
          tags_json?: NonNullable<Json>
        }
        Update: {
          business_id?: string
          created_at?: string
          email?: string | null
          id?: string
          instagram_handle?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          referred_by_customer_id?: string | null
          source?: string
          tags_json?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "customers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_referrer_business_fk"
            columns: ["referred_by_customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      handoff_requests: {
        Row: {
          business_id: string
          conversation_id: string | null
          created_at: string
          id: string
          reason: string | null
          resolved_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          conversation_id?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          resolved_at?: string | null
          status?: string
        }
        Update: {
          business_id?: string
          conversation_id?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          resolved_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "handoff_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_requests_conversation_id_business_id_fkey"
            columns: ["conversation_id", "business_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      knowledge_items: {
        Row: {
          active: boolean
          business_id: string
          content: string
          created_at: string
          id: string
          kind: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          business_id: string
          content: string
          created_at?: string
          id?: string
          kind?: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          business_id?: string
          content?: string
          created_at?: string
          id?: string
          kind?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_items_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          business_id: string
          created_at: string
          customer_id: string | null
          id: string
          notes: string | null
          source: string
          status: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          customer_id?: string | null
          id?: string
          notes?: string | null
          source?: string
          status?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          customer_id?: string | null
          id?: string
          notes?: string | null
          source?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_customer_business_fk"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "leads_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          business_id: string
          content: string
          conversation_id: string
          created_at: string
          delivery_status: string | null
          external_message_id: string | null
          id: string
          outbox_id: string | null
          sender_type: Database["public"]["Enums"]["sender_type"]
        }
        ComputedFields: never
        Insert: {
          business_id: string
          content: string
          conversation_id: string
          created_at?: string
          delivery_status?: string | null
          external_message_id?: string | null
          id?: string
          outbox_id?: string | null
          sender_type: Database["public"]["Enums"]["sender_type"]
        }
        Update: {
          business_id?: string
          content?: string
          conversation_id?: string
          created_at?: string
          delivery_status?: string | null
          external_message_id?: string | null
          id?: string
          outbox_id?: string | null
          sender_type?: Database["public"]["Enums"]["sender_type"]
        }
        Relationships: [
          {
            foreignKeyName: "messages_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_conversation_business_fk"
            columns: ["conversation_id", "business_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          active: boolean
          business_id: string
          created_at: string
          description: string | null
          id: string
          name: string
          price: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          business_id: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          price?: number | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          business_id?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          price?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          active: boolean
          business_id: string
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          name: string
          price: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          business_id: string
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          name: string
          price?: number
        }
        Update: {
          active?: boolean
          business_id?: string
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          name?: string
          price?: number
        }
        Relationships: [
          {
            foreignKeyName: "services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      staff: {
        Row: {
          active: boolean
          business_id: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          business_id: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          business_id?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_availability: {
        Row: {
          business_id: string
          end_time: string
          id: string
          staff_id: string
          start_time: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          end_time: string
          id?: string
          staff_id: string
          start_time: string
          weekday: number
        }
        Update: {
          business_id?: string
          end_time?: string
          id?: string
          staff_id?: string
          start_time?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "staff_availability_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_availability_staff_business_fk"
            columns: ["staff_id", "business_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "staff_availability_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_services: {
        Row: {
          business_id: string
          id: string
          service_id: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          id?: string
          service_id: string
          staff_id: string
        }
        Update: {
          business_id?: string
          id?: string
          service_id?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_services_service_business_fk"
            columns: ["service_id", "business_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "staff_services_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_services_staff_business_fk"
            columns: ["staff_id", "business_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "staff_services_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          business_id: string
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          plan_code: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan_code?: string
          status?: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan_code?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      tattoo_attachments: {
        Row: {
          bucket_id: string
          business_id: string
          conversation_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          file_size_bytes: number | null
          id: string
          kind: string
          metadata: NonNullable<Json>
          mime_type: string | null
          object_path: string
          original_name: string | null
          project_id: string | null
          request_id: string | null
        }
        ComputedFields: never
        Insert: {
          bucket_id?: string
          business_id: string
          conversation_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          file_size_bytes?: number | null
          id?: string
          kind: string
          metadata?: NonNullable<Json>
          mime_type?: string | null
          object_path: string
          original_name?: string | null
          project_id?: string | null
          request_id?: string | null
        }
        Update: {
          bucket_id?: string
          business_id?: string
          conversation_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          file_size_bytes?: number | null
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          mime_type?: string | null
          object_path?: string
          original_name?: string | null
          project_id?: string | null
          request_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_attachments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tattoo_attachments_conversation_id_business_id_fkey"
            columns: ["conversation_id", "business_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_attachments_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_attachments_project_id_business_id_fkey"
            columns: ["project_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_projects"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_attachments_request_id_business_id_fkey"
            columns: ["request_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_requests"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      tattoo_automation_jobs: {
        Row: {
          appointment_id: string | null
          attempts: number
          business_id: string
          created_at: string
          customer_id: string | null
          id: string
          kind: string
          last_error: string | null
          payload_json: NonNullable<Json>
          project_id: string | null
          scheduled_for: string
          sent_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          attempts?: number
          business_id: string
          created_at?: string
          customer_id?: string | null
          id?: string
          kind: string
          last_error?: string | null
          payload_json?: NonNullable<Json>
          project_id?: string | null
          scheduled_for: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          attempts?: number
          business_id?: string
          created_at?: string
          customer_id?: string | null
          id?: string
          kind?: string
          last_error?: string | null
          payload_json?: NonNullable<Json>
          project_id?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_automation_jobs_appointment_id_business_id_fkey"
            columns: ["appointment_id", "business_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_automation_jobs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tattoo_automation_jobs_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_automation_jobs_project_id_business_id_fkey"
            columns: ["project_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_projects"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      tattoo_automation_settings: {
        Row: {
          aftercare_enabled: boolean
          aftercare_hours_after: number
          aftercare_message: string | null
          aftercare_template_name: string | null
          appointment_reminder_enabled: boolean
          appointment_reminder_hours_before: number
          appointment_reminder_message: string | null
          appointment_reminder_template_name: string | null
          business_id: string
          created_at: string
          healed_photo_days_after: number
          healed_photo_enabled: boolean
          healed_photo_message: string | null
          healed_photo_template_name: string | null
          precare_enabled: boolean
          precare_hours_before: number
          precare_message: string | null
          precare_template_name: string | null
          retouch_check_days_after: number
          retouch_check_enabled: boolean
          retouch_check_message: string | null
          retouch_check_template_name: string | null
          updated_at: string
          whatsapp_template_language: string
        }
        ComputedFields: never
        Insert: {
          aftercare_enabled?: boolean
          aftercare_hours_after?: number
          aftercare_message?: string | null
          aftercare_template_name?: string | null
          appointment_reminder_enabled?: boolean
          appointment_reminder_hours_before?: number
          appointment_reminder_message?: string | null
          appointment_reminder_template_name?: string | null
          business_id: string
          created_at?: string
          healed_photo_days_after?: number
          healed_photo_enabled?: boolean
          healed_photo_message?: string | null
          healed_photo_template_name?: string | null
          precare_enabled?: boolean
          precare_hours_before?: number
          precare_message?: string | null
          precare_template_name?: string | null
          retouch_check_days_after?: number
          retouch_check_enabled?: boolean
          retouch_check_message?: string | null
          retouch_check_template_name?: string | null
          updated_at?: string
          whatsapp_template_language?: string
        }
        Update: {
          aftercare_enabled?: boolean
          aftercare_hours_after?: number
          aftercare_message?: string | null
          aftercare_template_name?: string | null
          appointment_reminder_enabled?: boolean
          appointment_reminder_hours_before?: number
          appointment_reminder_message?: string | null
          appointment_reminder_template_name?: string | null
          business_id?: string
          created_at?: string
          healed_photo_days_after?: number
          healed_photo_enabled?: boolean
          healed_photo_message?: string | null
          healed_photo_template_name?: string | null
          precare_enabled?: boolean
          precare_hours_before?: number
          precare_message?: string | null
          precare_template_name?: string | null
          retouch_check_days_after?: number
          retouch_check_enabled?: boolean
          retouch_check_message?: string | null
          retouch_check_template_name?: string | null
          updated_at?: string
          whatsapp_template_language?: string
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_automation_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      tattoo_consent_templates: {
        Row: {
          active: boolean
          body: string
          business_id: string
          created_at: string
          created_by: string | null
          id: string
          title: string
          version: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body: string
          business_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          title: string
          version: number
        }
        Update: {
          active?: boolean
          body?: string
          business_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          title?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_consent_templates_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      tattoo_consents: {
        Row: {
          accepted_at: string
          business_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          photo_consent: boolean
          project_id: string
          signature_method: string
          signer_name: string
          template_body_snapshot: string
          template_id: string
          template_title_snapshot: string
          template_version: number
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          business_id: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          photo_consent?: boolean
          project_id: string
          signature_method?: string
          signer_name: string
          template_body_snapshot: string
          template_id: string
          template_title_snapshot: string
          template_version: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          accepted_at?: string
          business_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          photo_consent?: boolean
          project_id?: string
          signature_method?: string
          signer_name?: string
          template_body_snapshot?: string
          template_id?: string
          template_title_snapshot?: string
          template_version?: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_consents_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tattoo_consents_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_consents_project_id_business_id_fkey"
            columns: ["project_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_projects"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_consents_template_id_business_id_fkey"
            columns: ["template_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_consent_templates"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      tattoo_deposits: {
        Row: {
          amount: number
          business_id: string
          created_at: string
          customer_id: string
          id: string
          method: string | null
          paid_at: string | null
          project_id: string | null
          quote_id: string | null
          reference: string | null
          refunded_at: string | null
          status: Database["public"]["Enums"]["deposit_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          created_at?: string
          customer_id: string
          id?: string
          method?: string | null
          paid_at?: string | null
          project_id?: string | null
          quote_id?: string | null
          reference?: string | null
          refunded_at?: string | null
          status?: Database["public"]["Enums"]["deposit_status"]
          updated_at?: string
        }
        Update: {
          amount?: number
          business_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          method?: string | null
          paid_at?: string | null
          project_id?: string | null
          quote_id?: string | null
          reference?: string | null
          refunded_at?: string | null
          status?: Database["public"]["Enums"]["deposit_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_deposits_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tattoo_deposits_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_deposits_project_id_business_id_fkey"
            columns: ["project_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_projects"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_deposits_quote_id_business_id_fkey"
            columns: ["quote_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_quotes"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      tattoo_expenses: {
        Row: {
          amount: number
          business_id: string
          category: string
          created_at: string
          created_by: string | null
          description: string
          id: string
          notes: string | null
          occurred_at: string
          payment_method: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          category?: string
          created_at?: string
          created_by?: string | null
          description: string
          id?: string
          notes?: string | null
          occurred_at?: string
          payment_method?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          business_id?: string
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          notes?: string | null
          occurred_at?: string
          payment_method?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_expenses_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      tattoo_intake_sessions: {
        Row: {
          body_area: string | null
          business_id: string
          color_mode: string | null
          completed_at: string | null
          conversation_id: string
          cover_up: boolean | null
          created_at: string
          customer_id: string
          height_cm: number | null
          id: string
          idea_description: string | null
          reference_notes: string | null
          status: string
          style: string | null
          updated_at: string
          width_cm: number | null
        }
        ComputedFields: never
        Insert: {
          body_area?: string | null
          business_id: string
          color_mode?: string | null
          completed_at?: string | null
          conversation_id: string
          cover_up?: boolean | null
          created_at?: string
          customer_id: string
          height_cm?: number | null
          id?: string
          idea_description?: string | null
          reference_notes?: string | null
          status?: string
          style?: string | null
          updated_at?: string
          width_cm?: number | null
        }
        Update: {
          body_area?: string | null
          business_id?: string
          color_mode?: string | null
          completed_at?: string | null
          conversation_id?: string
          cover_up?: boolean | null
          created_at?: string
          customer_id?: string
          height_cm?: number | null
          id?: string
          idea_description?: string | null
          reference_notes?: string | null
          status?: string
          style?: string | null
          updated_at?: string
          width_cm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_intake_sessions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tattoo_intake_sessions_conversation_id_business_id_fkey"
            columns: ["conversation_id", "business_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_intake_sessions_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      tattoo_payment_settings: {
        Row: {
          business_id: string
          created_at: string
          deposit_required_before_schedule: boolean
          payment_instructions: string | null
          pix_enabled: boolean
          pix_key: string | null
          pix_key_type: string | null
          receiver_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          deposit_required_before_schedule?: boolean
          payment_instructions?: string | null
          pix_enabled?: boolean
          pix_key?: string | null
          pix_key_type?: string | null
          receiver_name?: string | null
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          deposit_required_before_schedule?: boolean
          payment_instructions?: string | null
          pix_enabled?: boolean
          pix_key?: string | null
          pix_key_type?: string | null
          receiver_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_payment_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      tattoo_payments: {
        Row: {
          amount: number
          business_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          deposit_id: string | null
          id: string
          kind: string
          method: string | null
          paid_at: string
          project_id: string
          quote_id: string | null
          reference: string | null
          refund_reason: string | null
          refunded_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          deposit_id?: string | null
          id?: string
          kind: string
          method?: string | null
          paid_at?: string
          project_id: string
          quote_id?: string | null
          reference?: string | null
          refund_reason?: string | null
          refunded_at?: string | null
          status?: string
        }
        Update: {
          amount?: number
          business_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          deposit_id?: string | null
          id?: string
          kind?: string
          method?: string | null
          paid_at?: string
          project_id?: string
          quote_id?: string | null
          reference?: string | null
          refund_reason?: string | null
          refunded_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_payments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tattoo_payments_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_payments_deposit_id_business_id_fkey"
            columns: ["deposit_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_deposits"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_payments_project_id_business_id_fkey"
            columns: ["project_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_projects"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_payments_quote_id_business_id_fkey"
            columns: ["quote_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_quotes"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      tattoo_portfolio_items: {
        Row: {
          attachment_id: string
          business_id: string
          caption: string | null
          created_at: string
          created_by: string | null
          featured: boolean
          id: string
          project_id: string
          published_at: string | null
          tags_json: NonNullable<Json>
          title: string
          updated_at: string
          visible: boolean
        }
        ComputedFields: never
        Insert: {
          attachment_id: string
          business_id: string
          caption?: string | null
          created_at?: string
          created_by?: string | null
          featured?: boolean
          id?: string
          project_id: string
          published_at?: string | null
          tags_json?: NonNullable<Json>
          title: string
          updated_at?: string
          visible?: boolean
        }
        Update: {
          attachment_id?: string
          business_id?: string
          caption?: string | null
          created_at?: string
          created_by?: string | null
          featured?: boolean
          id?: string
          project_id?: string
          published_at?: string | null
          tags_json?: NonNullable<Json>
          title?: string
          updated_at?: string
          visible?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_portfolio_items_attachment_id_fkey"
            columns: ["attachment_id"]
            isOneToOne: false
            referencedRelation: "tattoo_attachments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tattoo_portfolio_items_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tattoo_portfolio_items_project_id_business_id_fkey"
            columns: ["project_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_projects"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      tattoo_projects: {
        Row: {
          accepted_quote_id: string | null
          aftercare_sent_at: string | null
          body_area: string | null
          business_id: string
          cancel_reason: string | null
          cancelled_at: string | null
          color_mode: string | null
          completed_at: string | null
          cover_up: boolean
          created_at: string
          customer_id: string
          design_notes: string | null
          healed_photo_requested_at: string | null
          height_cm: number | null
          id: string
          reference_notes: string | null
          request_id: string | null
          status: Database["public"]["Enums"]["tattoo_project_status"]
          style: string | null
          title: string
          updated_at: string
          width_cm: number | null
        }
        ComputedFields: never
        Insert: {
          accepted_quote_id?: string | null
          aftercare_sent_at?: string | null
          body_area?: string | null
          business_id: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          color_mode?: string | null
          completed_at?: string | null
          cover_up?: boolean
          created_at?: string
          customer_id: string
          design_notes?: string | null
          healed_photo_requested_at?: string | null
          height_cm?: number | null
          id?: string
          reference_notes?: string | null
          request_id?: string | null
          status?: Database["public"]["Enums"]["tattoo_project_status"]
          style?: string | null
          title: string
          updated_at?: string
          width_cm?: number | null
        }
        Update: {
          accepted_quote_id?: string | null
          aftercare_sent_at?: string | null
          body_area?: string | null
          business_id?: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          color_mode?: string | null
          completed_at?: string | null
          cover_up?: boolean
          created_at?: string
          customer_id?: string
          design_notes?: string | null
          healed_photo_requested_at?: string | null
          height_cm?: number | null
          id?: string
          reference_notes?: string | null
          request_id?: string | null
          status?: Database["public"]["Enums"]["tattoo_project_status"]
          style?: string | null
          title?: string
          updated_at?: string
          width_cm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_projects_accepted_quote_id_business_id_fkey"
            columns: ["accepted_quote_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_quotes"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_projects_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tattoo_projects_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_projects_request_id_business_id_fkey"
            columns: ["request_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_requests"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      tattoo_quote_settings: {
        Row: {
          auto_quote_enabled: boolean
          auto_quote_max: number | null
          body_area_multipliers_json: NonNullable<Json>
          business_id: string
          color_surcharge_percent: number
          coverup_surcharge_percent: number
          created_at: string
          default_deposit_percent: number
          default_service_id: string | null
          default_staff_id: string | null
          hourly_rate: number | null
          manual_review_body_areas_json: NonNullable<Json>
          minimum_price: number | null
          price_per_cm2: number | null
          size_rules_json: NonNullable<Json>
          style_multipliers_json: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_quote_enabled?: boolean
          auto_quote_max?: number | null
          body_area_multipliers_json?: NonNullable<Json>
          business_id: string
          color_surcharge_percent?: number
          coverup_surcharge_percent?: number
          created_at?: string
          default_deposit_percent?: number
          default_service_id?: string | null
          default_staff_id?: string | null
          hourly_rate?: number | null
          manual_review_body_areas_json?: NonNullable<Json>
          minimum_price?: number | null
          price_per_cm2?: number | null
          size_rules_json?: NonNullable<Json>
          style_multipliers_json?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          auto_quote_enabled?: boolean
          auto_quote_max?: number | null
          body_area_multipliers_json?: NonNullable<Json>
          business_id?: string
          color_surcharge_percent?: number
          coverup_surcharge_percent?: number
          created_at?: string
          default_deposit_percent?: number
          default_service_id?: string | null
          default_staff_id?: string | null
          hourly_rate?: number | null
          manual_review_body_areas_json?: NonNullable<Json>
          minimum_price?: number | null
          price_per_cm2?: number | null
          size_rules_json?: NonNullable<Json>
          style_multipliers_json?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_quote_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tattoo_quote_settings_default_service_business_fk"
            columns: ["default_service_id", "business_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_quote_settings_default_staff_business_fk"
            columns: ["default_staff_id", "business_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      tattoo_quotes: {
        Row: {
          accepted_at: string | null
          business_id: string
          calculation_json: NonNullable<Json>
          created_at: string
          customer_id: string | null
          deposit_amount: number | null
          discount_amount: number
          explanation: string | null
          fixed_amount: number | null
          id: string
          manual_review_required: boolean
          maximum_amount: number | null
          minimum_amount: number | null
          request_id: string
          sent_at: string | null
          status: Database["public"]["Enums"]["tattoo_quote_status"]
          updated_at: string
          valid_until: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          business_id: string
          calculation_json?: NonNullable<Json>
          created_at?: string
          customer_id?: string | null
          deposit_amount?: number | null
          discount_amount?: number
          explanation?: string | null
          fixed_amount?: number | null
          id?: string
          manual_review_required?: boolean
          maximum_amount?: number | null
          minimum_amount?: number | null
          request_id: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["tattoo_quote_status"]
          updated_at?: string
          valid_until?: string | null
          version?: number
        }
        Update: {
          accepted_at?: string | null
          business_id?: string
          calculation_json?: NonNullable<Json>
          created_at?: string
          customer_id?: string | null
          deposit_amount?: number | null
          discount_amount?: number
          explanation?: string | null
          fixed_amount?: number | null
          id?: string
          manual_review_required?: boolean
          maximum_amount?: number | null
          minimum_amount?: number | null
          request_id?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["tattoo_quote_status"]
          updated_at?: string
          valid_until?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_quotes_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tattoo_quotes_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_quotes_request_id_business_id_fkey"
            columns: ["request_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_requests"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      tattoo_requests: {
        Row: {
          body_area: string | null
          business_id: string
          color_mode: string | null
          complexity: string | null
          conversation_id: string | null
          cover_up: boolean
          created_at: string
          customer_id: string | null
          height_cm: number | null
          id: string
          idea_description: string
          missing_fields_json: NonNullable<Json>
          reference_notes: string | null
          source: string
          status: Database["public"]["Enums"]["tattoo_request_status"]
          style: string | null
          text_content: string | null
          updated_at: string
          width_cm: number | null
        }
        ComputedFields: never
        Insert: {
          body_area?: string | null
          business_id: string
          color_mode?: string | null
          complexity?: string | null
          conversation_id?: string | null
          cover_up?: boolean
          created_at?: string
          customer_id?: string | null
          height_cm?: number | null
          id?: string
          idea_description: string
          missing_fields_json?: NonNullable<Json>
          reference_notes?: string | null
          source?: string
          status?: Database["public"]["Enums"]["tattoo_request_status"]
          style?: string | null
          text_content?: string | null
          updated_at?: string
          width_cm?: number | null
        }
        Update: {
          body_area?: string | null
          business_id?: string
          color_mode?: string | null
          complexity?: string | null
          conversation_id?: string | null
          cover_up?: boolean
          created_at?: string
          customer_id?: string | null
          height_cm?: number | null
          id?: string
          idea_description?: string
          missing_fields_json?: NonNullable<Json>
          reference_notes?: string | null
          source?: string
          status?: Database["public"]["Enums"]["tattoo_request_status"]
          style?: string | null
          text_content?: string | null
          updated_at?: string
          width_cm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tattoo_requests_conversation_id_business_id_fkey"
            columns: ["conversation_id", "business_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_requests_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      tattoo_scheduling_sessions: {
        Row: {
          business_id: string
          completed_at: string | null
          conversation_id: string
          created_at: string
          customer_id: string
          id: string
          offered_slots_json: NonNullable<Json>
          project_id: string
          requested_date: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          completed_at?: string | null
          conversation_id: string
          created_at?: string
          customer_id: string
          id?: string
          offered_slots_json?: NonNullable<Json>
          project_id: string
          requested_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          completed_at?: string | null
          conversation_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          offered_slots_json?: NonNullable<Json>
          project_id?: string
          requested_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_scheduling_sessions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tattoo_scheduling_sessions_conversation_id_business_id_fkey"
            columns: ["conversation_id", "business_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_scheduling_sessions_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_scheduling_sessions_project_id_business_id_fkey"
            columns: ["project_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_projects"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      tattoo_sessions: {
        Row: {
          appointment_id: string | null
          business_id: string
          created_at: string
          id: string
          notes: string | null
          planned_duration_minutes: number | null
          project_id: string
          session_number: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          business_id: string
          created_at?: string
          id?: string
          notes?: string | null
          planned_duration_minutes?: number | null
          project_id: string
          session_number?: number
          status?: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          business_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          planned_duration_minutes?: number | null
          project_id?: string
          session_number?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tattoo_sessions_appointment_id_business_id_fkey"
            columns: ["appointment_id", "business_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tattoo_sessions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tattoo_sessions_project_id_business_id_fkey"
            columns: ["project_id", "business_id"]
            isOneToOne: false
            referencedRelation: "tattoo_projects"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      usage_events: {
        Row: {
          amount: number
          business_id: string
          created_at: string
          id: string
          metadata: Json | null
          type: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          business_id: string
          created_at?: string
          id?: string
          metadata?: Json | null
          type: string
        }
        Update: {
          amount?: number
          business_id?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_connections: {
        Row: {
          business_id: string
          created_at: string
          display_phone_number: string | null
          id: string
          last_error: string | null
          last_webhook_at: string | null
          phone_number_id: string | null
          status: Database["public"]["Enums"]["whatsapp_connection_status"]
          updated_at: string
          waba_id: string | null
          webhook_verify_token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          display_phone_number?: string | null
          id?: string
          last_error?: string | null
          last_webhook_at?: string | null
          phone_number_id?: string | null
          status?: Database["public"]["Enums"]["whatsapp_connection_status"]
          updated_at?: string
          waba_id?: string | null
          webhook_verify_token_hash?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          display_phone_number?: string | null
          id?: string
          last_error?: string | null
          last_webhook_at?: string | null
          phone_number_id?: string | null
          status?: Database["public"]["Enums"]["whatsapp_connection_status"]
          updated_at?: string
          waba_id?: string | null
          webhook_verify_token_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_connections_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_events: {
        Row: {
          business_id: string
          event_type: string
          external_event_key: string
          id: string
          payload_json: NonNullable<Json>
          processed_at: string | null
          processing_error: string | null
          received_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          event_type?: string
          external_event_key: string
          id?: string
          payload_json?: NonNullable<Json>
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Update: {
          business_id?: string
          event_type?: string
          external_event_key?: string
          id?: string
          payload_json?: NonNullable<Json>
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_outbox: {
        Row: {
          attempts: number
          business_id: string
          content: string
          conversation_id: string
          created_at: string
          customer_id: string | null
          delivery_status: string | null
          external_message_id: string | null
          id: string
          last_error: string | null
          message_type: string
          recipient_phone: string
          sent_at: string | null
          status: string
          template_language: string | null
          template_name: string | null
          template_params_json: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          business_id: string
          content: string
          conversation_id: string
          created_at?: string
          customer_id?: string | null
          delivery_status?: string | null
          external_message_id?: string | null
          id?: string
          last_error?: string | null
          message_type?: string
          recipient_phone: string
          sent_at?: string | null
          status?: string
          template_language?: string | null
          template_name?: string | null
          template_params_json?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          attempts?: number
          business_id?: string
          content?: string
          conversation_id?: string
          created_at?: string
          customer_id?: string | null
          delivery_status?: string | null
          external_message_id?: string | null
          id?: string
          last_error?: string | null
          message_type?: string
          recipient_phone?: string
          sent_at?: string | null
          status?: string
          template_language?: string | null
          template_name?: string | null
          template_params_json?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_outbox_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_outbox_conversation_id_business_id_fkey"
            columns: ["conversation_id", "business_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "whatsapp_outbox_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_tattoo_consent: {
        Args: {
          _business_id: string
          _photo_consent?: boolean
          _project_id: string
          _signature_method?: string
          _signer_name: string
        }
        Returns: string
      }
      cancel_tattoo_project: {
        Args: { _business_id: string; _project_id: string; _reason?: string }
        Returns: string
      }
      complete_tattoo_project: {
        Args: { _business_id: string; _project_id: string }
        Returns: string
      }
      create_business: {
        Args: { _description?: string; _name: string }
        Returns: string
      }
      create_tattoo_session: {
        Args: {
          _appointment_id: string
          _business_id: string
          _notes?: string
          _planned_duration_minutes?: number
          _project_id: string
        }
        Returns: Json
      }
      publish_tattoo_consent_template: {
        Args: { _body: string; _business_id: string; _title: string }
        Returns: string
      }
      record_tattoo_project_payment: {
        Args: {
          _amount: number
          _business_id: string
          _method?: string
          _project_id: string
          _reference?: string
        }
        Returns: string
      }
      refund_tattoo_payment: {
        Args: { _business_id: string; _payment_id: string; _reason: string }
        Returns: undefined
      }
      resync_tattoo_automation_jobs: {
        Args: { _business_id: string }
        Returns: number
      }
      void_tattoo_expense: {
        Args: { _business_id: string; _expense_id: string; _reason: string }
        Returns: undefined
      }
    }
    Enums: {
      appointment_status: "scheduled" | "completed" | "cancelled" | "no_show"
      conversation_status: "open" | "closed"
      deposit_status: "pending" | "paid" | "waived" | "refunded"
      member_role: "owner" | "admin" | "attendant"
      sender_type: "customer" | "ai" | "human"
      tattoo_project_status:
        | "design"
        | "planned"
        | "in_progress"
        | "completed"
        | "cancelled"
      tattoo_quote_status:
        | "draft"
        | "review_required"
        | "sent"
        | "accepted"
        | "rejected"
        | "expired"
        | "converted"
      tattoo_request_status:
        | "new"
        | "waiting_info"
        | "ready_for_quote"
        | "quoted"
        | "approved"
        | "rejected"
        | "expired"
        | "converted"
      whatsapp_connection_status:
        | "disconnected"
        | "configured"
        | "connected"
        | "error"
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
    Enums: {
      appointment_status: ["scheduled", "completed", "cancelled", "no_show"],
      conversation_status: ["open", "closed"],
      deposit_status: ["pending", "paid", "waived", "refunded"],
      member_role: ["owner", "admin", "attendant"],
      sender_type: ["customer", "ai", "human"],
      tattoo_project_status: [
        "design",
        "planned",
        "in_progress",
        "completed",
        "cancelled",
      ],
      tattoo_quote_status: [
        "draft",
        "review_required",
        "sent",
        "accepted",
        "rejected",
        "expired",
        "converted",
      ],
      tattoo_request_status: [
        "new",
        "waiting_info",
        "ready_for_quote",
        "quoted",
        "approved",
        "rejected",
        "expired",
        "converted",
      ],
      whatsapp_connection_status: [
        "disconnected",
        "configured",
        "connected",
        "error",
      ],
    },
  },
} as const
