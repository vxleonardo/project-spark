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
      addon_catalog: {
        Row: {
          availability_status: string
          billing_model: string
          category: string
          code: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          metadata: NonNullable<Json>
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          availability_status?: string
          billing_model: string
          category: string
          code: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          metadata?: NonNullable<Json>
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          availability_status?: string
          billing_model?: string
          category?: string
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          metadata?: NonNullable<Json>
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      addon_entitlements: {
        Row: {
          addon_id: string
          config: NonNullable<Json>
          created_at: string
          default_limit: number | null
          feature_code: string
          id: string
        }
        ComputedFields: never
        Insert: {
          addon_id: string
          config?: NonNullable<Json>
          created_at?: string
          default_limit?: number | null
          feature_code: string
          id?: string
        }
        Update: {
          addon_id?: string
          config?: NonNullable<Json>
          created_at?: string
          default_limit?: number | null
          feature_code?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addon_entitlements_addon_id_fkey"
            columns: ["addon_id"]
            isOneToOne: false
            referencedRelation: "addon_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      addon_prices: {
        Row: {
          addon_id: string
          amount_cents: number
          billing_interval: string
          created_at: string
          currency: string
          hard_limit_units: number | null
          id: string
          included_units: number | null
          is_active: boolean
          metering_metric_code: string | null
          overage_unit_amount_micros: number | null
          trial_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          addon_id: string
          amount_cents: number
          billing_interval: string
          created_at?: string
          currency?: string
          hard_limit_units?: number | null
          id?: string
          included_units?: number | null
          is_active?: boolean
          metering_metric_code?: string | null
          overage_unit_amount_micros?: number | null
          trial_days?: number
          updated_at?: string
        }
        Update: {
          addon_id?: string
          amount_cents?: number
          billing_interval?: string
          created_at?: string
          currency?: string
          hard_limit_units?: number | null
          id?: string
          included_units?: number | null
          is_active?: boolean
          metering_metric_code?: string | null
          overage_unit_amount_micros?: number | null
          trial_days?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "addon_prices_addon_id_fkey"
            columns: ["addon_id"]
            isOneToOne: false
            referencedRelation: "addon_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      addon_subscription_payments: {
        Row: {
          addon_price_id: string | null
          addon_subscription_id: string
          amount_cents: number
          created_at: string
          currency: string
          due_at: string | null
          external_reference: string | null
          id: string
          metadata: NonNullable<Json>
          paid_at: string | null
          provider: string | null
          provider_event_key: string | null
          provider_invoice_id: string | null
          provider_payment_id: string | null
          provider_status: string | null
          reference_month: string
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          addon_price_id?: string | null
          addon_subscription_id: string
          amount_cents: number
          created_at?: string
          currency?: string
          due_at?: string | null
          external_reference?: string | null
          id?: string
          metadata?: NonNullable<Json>
          paid_at?: string | null
          provider?: string | null
          provider_event_key?: string | null
          provider_invoice_id?: string | null
          provider_payment_id?: string | null
          provider_status?: string | null
          reference_month: string
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          addon_price_id?: string | null
          addon_subscription_id?: string
          amount_cents?: number
          created_at?: string
          currency?: string
          due_at?: string | null
          external_reference?: string | null
          id?: string
          metadata?: NonNullable<Json>
          paid_at?: string | null
          provider?: string | null
          provider_event_key?: string | null
          provider_invoice_id?: string | null
          provider_payment_id?: string | null
          provider_status?: string | null
          reference_month?: string
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "addon_subscription_payments_addon_price_id_fkey"
            columns: ["addon_price_id"]
            isOneToOne: false
            referencedRelation: "addon_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "addon_subscription_payments_addon_subscription_id_fkey"
            columns: ["addon_subscription_id"]
            isOneToOne: false
            referencedRelation: "store_addon_subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "addon_subscription_payments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "addon_subscription_payments_subscription_store_fk"
            columns: ["addon_subscription_id", "store_id"]
            isOneToOne: false
            referencedRelation: "store_addon_subscriptions"
            referencedColumns: ["id", "store_id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_kind: string
          actor_user_id: string | null
          context: NonNullable<Json>
          created_at: string
          entity: string
          entity_id: string | null
          id: string
          store_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_kind?: string
          actor_user_id?: string | null
          context?: NonNullable<Json>
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: string
          store_id?: string | null
        }
        Update: {
          action?: string
          actor_kind?: string
          actor_user_id?: string | null
          context?: NonNullable<Json>
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: string
          store_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_policy: {
        Row: {
          annual_months_charged: number
          fallback_plan_code: string
          payment_grace_days: number
          policy_key: string
          reminder_days: number[]
          restrict_growth_after_days: number
          restrict_writes_after_days: number
          suspend_orders_after_days: number
          trial_days: number
          trial_plan_code: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annual_months_charged: number
          fallback_plan_code: string
          payment_grace_days: number
          policy_key: string
          reminder_days?: number[]
          restrict_growth_after_days: number
          restrict_writes_after_days: number
          suspend_orders_after_days: number
          trial_days: number
          trial_plan_code: string
          updated_at?: string
        }
        Update: {
          annual_months_charged?: number
          fallback_plan_code?: string
          payment_grace_days?: number
          policy_key?: string
          reminder_days?: number[]
          restrict_growth_after_days?: number
          restrict_writes_after_days?: number
          suspend_orders_after_days?: number
          trial_days?: number
          trial_plan_code?: string
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          archived_at: string | null
          created_at: string
          description: string | null
          id: string
          image_path: string | null
          image_url: string | null
          is_active: boolean
          is_archived: boolean
          name: string
          parent_id: string | null
          sort_order: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_path?: string | null
          image_url?: string | null
          is_active?: boolean
          is_archived?: boolean
          name: string
          parent_id?: string | null
          sort_order?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_path?: string | null
          image_url?: string | null
          is_active?: boolean
          is_archived?: boolean
          name?: string
          parent_id?: string | null
          sort_order?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_same_store_fk"
            columns: ["parent_id", "store_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "categories_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      category_profiles: {
        Row: {
          code: string
          created_at: string
          default_banner_url: string | null
          default_capabilities: NonNullable<Json>
          description: string | null
          icon: string | null
          id: string
          is_active: boolean
          name: string
          product_templates: NonNullable<Json>
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          default_banner_url?: string | null
          default_capabilities?: NonNullable<Json>
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          product_templates?: NonNullable<Json>
          sort_order?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          default_banner_url?: string | null
          default_capabilities?: NonNullable<Json>
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          product_templates?: NonNullable<Json>
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      combo_items: {
        Row: {
          combo_id: string
          created_at: string
          id: string
          product_id: string
          quantity: number
          sort_order: number
          store_id: string
          updated_at: string
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          combo_id: string
          created_at?: string
          id?: string
          product_id: string
          quantity?: number
          sort_order?: number
          store_id: string
          updated_at?: string
          variant_id?: string | null
        }
        Update: {
          combo_id?: string
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          sort_order?: number
          store_id?: string
          updated_at?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "combo_items_combo_same_store_fk"
            columns: ["combo_id", "store_id"]
            isOneToOne: false
            referencedRelation: "combos"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "combo_items_product_same_store_fk"
            columns: ["product_id", "store_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "combo_items_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "combo_items_variant_same_store_fk"
            columns: ["variant_id", "store_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id", "store_id"]
          },
        ]
      }
      combos: {
        Row: {
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          price: number
          sort_order: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          price: number
          sort_order?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          price?: number
          sort_order?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "combos_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_action_intents: {
        Row: {
          action: string
          courier_id: string
          created_at: string
          delivery_id: string | null
          id: string
          idempotency_key: string
          result: Json | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          courier_id: string
          created_at?: string
          delivery_id?: string | null
          id?: string
          idempotency_key: string
          result?: Json | null
          store_id: string
        }
        Update: {
          action?: string
          courier_id?: string
          created_at?: string
          delivery_id?: string | null
          id?: string
          idempotency_key?: string
          result?: Json | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "courier_action_intents_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_auth_identities: {
        Row: {
          auth_user_id: string
          courier_id: string
          created_at: string
          id: string
          is_login_enabled: boolean
          login_identifier: string
          password_changed_at: string | null
          requires_password_change: boolean
          store_id: string
          synthetic_email: string
          temporary_password_issued_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_user_id: string
          courier_id: string
          created_at?: string
          id?: string
          is_login_enabled?: boolean
          login_identifier: string
          password_changed_at?: string | null
          requires_password_change?: boolean
          store_id: string
          synthetic_email: string
          temporary_password_issued_at?: string | null
          updated_at?: string
        }
        Update: {
          auth_user_id?: string
          courier_id?: string
          created_at?: string
          id?: string
          is_login_enabled?: boolean
          login_identifier?: string
          password_changed_at?: string | null
          requires_password_change?: boolean
          store_id?: string
          synthetic_email?: string
          temporary_password_issued_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courier_auth_identities_courier_fk"
            columns: ["courier_id", "store_id"]
            isOneToOne: false
            referencedRelation: "courier_delivery_counts"
            referencedColumns: ["courier_id", "store_id"]
          },
          {
            foreignKeyName: "courier_auth_identities_courier_fk"
            columns: ["courier_id", "store_id"]
            isOneToOne: false
            referencedRelation: "couriers"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "courier_auth_identities_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_provisioning_intents: {
        Row: {
          courier_id: string | null
          created_at: string
          id: string
          idempotency_key: string
          request_hash: string
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          courier_id?: string | null
          created_at?: string
          id?: string
          idempotency_key: string
          request_hash: string
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          courier_id?: string | null
          created_at?: string
          id?: string
          idempotency_key?: string
          request_hash?: string
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courier_intents_courier_same_store_fk"
            columns: ["courier_id", "store_id"]
            isOneToOne: false
            referencedRelation: "courier_delivery_counts"
            referencedColumns: ["courier_id", "store_id"]
          },
          {
            foreignKeyName: "courier_intents_courier_same_store_fk"
            columns: ["courier_id", "store_id"]
            isOneToOne: false
            referencedRelation: "couriers"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "courier_provisioning_intents_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      couriers: {
        Row: {
          can_accept_deliveries: boolean
          created_at: string
          deactivated_at: string | null
          full_name: string
          id: string
          is_online: boolean
          last_seen_at: string | null
          phone: string
          plate: string | null
          status: Database["public"]["Enums"]["courier_status"]
          store_id: string
          updated_at: string
          user_id: string | null
          vehicle: string
          version: number
        }
        ComputedFields: never
        Insert: {
          can_accept_deliveries?: boolean
          created_at?: string
          deactivated_at?: string | null
          full_name: string
          id?: string
          is_online?: boolean
          last_seen_at?: string | null
          phone: string
          plate?: string | null
          status?: Database["public"]["Enums"]["courier_status"]
          store_id: string
          updated_at?: string
          user_id?: string | null
          vehicle?: string
          version?: number
        }
        Update: {
          can_accept_deliveries?: boolean
          created_at?: string
          deactivated_at?: string | null
          full_name?: string
          id?: string
          is_online?: boolean
          last_seen_at?: string | null
          phone?: string
          plate?: string | null
          status?: Database["public"]["Enums"]["courier_status"]
          store_id?: string
          updated_at?: string
          user_id?: string | null
          vehicle?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "couriers_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_addresses: {
        Row: {
          address_fingerprint: string | null
          complement: string | null
          created_at: string
          customer_id: string
          geocoded_at: string | null
          geocoding_precision: string | null
          geocoding_provider: string | null
          geocoding_status: string
          google_place_id: string | null
          has_no_number: boolean
          id: string
          is_default: boolean
          label: string | null
          last_used_at: string | null
          latitude: number | null
          location_accuracy_meters: number | null
          location_source: string
          location_verified_at: string | null
          longitude: number | null
          neighborhood_id: string | null
          neighborhood_name: string
          number: string | null
          provider_place_id: string | null
          reference: string | null
          store_id: string
          street: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_fingerprint?: string | null
          complement?: string | null
          created_at?: string
          customer_id: string
          geocoded_at?: string | null
          geocoding_precision?: string | null
          geocoding_provider?: string | null
          geocoding_status?: string
          google_place_id?: string | null
          has_no_number?: boolean
          id?: string
          is_default?: boolean
          label?: string | null
          last_used_at?: string | null
          latitude?: number | null
          location_accuracy_meters?: number | null
          location_source?: string
          location_verified_at?: string | null
          longitude?: number | null
          neighborhood_id?: string | null
          neighborhood_name: string
          number?: string | null
          provider_place_id?: string | null
          reference?: string | null
          store_id: string
          street: string
          updated_at?: string
        }
        Update: {
          address_fingerprint?: string | null
          complement?: string | null
          created_at?: string
          customer_id?: string
          geocoded_at?: string | null
          geocoding_precision?: string | null
          geocoding_provider?: string | null
          geocoding_status?: string
          google_place_id?: string | null
          has_no_number?: boolean
          id?: string
          is_default?: boolean
          label?: string | null
          last_used_at?: string | null
          latitude?: number | null
          location_accuracy_meters?: number | null
          location_source?: string
          location_verified_at?: string | null
          longitude?: number | null
          neighborhood_id?: string | null
          neighborhood_name?: string
          number?: string | null
          provider_place_id?: string | null
          reference?: string | null
          store_id?: string
          street?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_addresses_customer_same_store_fk"
            columns: ["customer_id", "store_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "customer_addresses_neighborhood_same_store_fk"
            columns: ["neighborhood_id", "store_id"]
            isOneToOne: false
            referencedRelation: "neighborhoods"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "customer_addresses_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          created_at: string
          first_name: string
          id: string
          last_order_at: string | null
          notes: string | null
          orders_count: number
          phone: string | null
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_name: string
          id?: string
          last_order_at?: string | null
          notes?: string | null
          orders_count?: number
          phone?: string | null
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          first_name?: string
          id?: string
          last_order_at?: string | null
          notes?: string | null
          orders_count?: number
          phone?: string | null
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      deliveries: {
        Row: {
          accepted_at: string | null
          arrived_at_store_at: string | null
          assigned_at: string | null
          assigned_by_user_id: string | null
          cancelled_at: string | null
          completed_at: string | null
          courier_id: string | null
          created_at: string
          id: string
          notes: string | null
          order_id: string
          picked_up_at: string | null
          reason_code: string | null
          return_note: string | null
          return_reason_code: string | null
          return_started_at: string | null
          returned_to_store_at: string | null
          route_distance_meters: number | null
          route_duration_seconds: number | null
          route_estimated_at: string | null
          route_is_approximate: boolean
          route_metadata: NonNullable<Json>
          route_mode: string | null
          route_provider: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["delivery_status"]
          store_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          arrived_at_store_at?: string | null
          assigned_at?: string | null
          assigned_by_user_id?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          courier_id?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          order_id: string
          picked_up_at?: string | null
          reason_code?: string | null
          return_note?: string | null
          return_reason_code?: string | null
          return_started_at?: string | null
          returned_to_store_at?: string | null
          route_distance_meters?: number | null
          route_duration_seconds?: number | null
          route_estimated_at?: string | null
          route_is_approximate?: boolean
          route_metadata?: NonNullable<Json>
          route_mode?: string | null
          route_provider?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
          store_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          accepted_at?: string | null
          arrived_at_store_at?: string | null
          assigned_at?: string | null
          assigned_by_user_id?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          courier_id?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          order_id?: string
          picked_up_at?: string | null
          reason_code?: string | null
          return_note?: string | null
          return_reason_code?: string | null
          return_started_at?: string | null
          returned_to_store_at?: string | null
          route_distance_meters?: number | null
          route_duration_seconds?: number | null
          route_estimated_at?: string | null
          route_is_approximate?: boolean
          route_metadata?: NonNullable<Json>
          route_mode?: string | null
          route_provider?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
          store_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "deliveries_assigned_by_user_id_fkey"
            columns: ["assigned_by_user_id"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_courier_same_store_fk"
            columns: ["courier_id", "store_id"]
            isOneToOne: false
            referencedRelation: "courier_delivery_counts"
            referencedColumns: ["courier_id", "store_id"]
          },
          {
            foreignKeyName: "deliveries_courier_same_store_fk"
            columns: ["courier_id", "store_id"]
            isOneToOne: false
            referencedRelation: "couriers"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "deliveries_order_same_store_fk"
            columns: ["order_id", "store_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "deliveries_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_events: {
        Row: {
          actor_user_id: string | null
          courier_id: string | null
          created_at: string
          delivery_id: string
          delivery_version: number | null
          description: string | null
          id: string
          kind: Database["public"]["Enums"]["delivery_event_type"]
          latitude: number | null
          longitude: number | null
          previous_courier_id: string | null
          reason_code: string | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          courier_id?: string | null
          created_at?: string
          delivery_id: string
          delivery_version?: number | null
          description?: string | null
          id?: string
          kind: Database["public"]["Enums"]["delivery_event_type"]
          latitude?: number | null
          longitude?: number | null
          previous_courier_id?: string | null
          reason_code?: string | null
          store_id: string
        }
        Update: {
          actor_user_id?: string | null
          courier_id?: string | null
          created_at?: string
          delivery_id?: string
          delivery_version?: number | null
          description?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["delivery_event_type"]
          latitude?: number | null
          longitude?: number | null
          previous_courier_id?: string | null
          reason_code?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_events_courier_same_store_fk"
            columns: ["courier_id", "store_id"]
            isOneToOne: false
            referencedRelation: "courier_delivery_counts"
            referencedColumns: ["courier_id", "store_id"]
          },
          {
            foreignKeyName: "delivery_events_courier_same_store_fk"
            columns: ["courier_id", "store_id"]
            isOneToOne: false
            referencedRelation: "couriers"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "delivery_events_delivery_same_store_fk"
            columns: ["delivery_id", "store_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "delivery_events_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_occurrences: {
        Row: {
          code: string
          courier_id: string | null
          created_at: string
          delivery_id: string
          id: string
          note: string | null
          requires_store_attention: boolean
          resolution_note: string | null
          resolved_at: string | null
          resolved_by_user_id: string | null
          store_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          code: string
          courier_id?: string | null
          created_at?: string
          delivery_id: string
          id?: string
          note?: string | null
          requires_store_attention?: boolean
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by_user_id?: string | null
          store_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          code?: string
          courier_id?: string | null
          created_at?: string
          delivery_id?: string
          id?: string
          note?: string | null
          requires_store_attention?: boolean
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by_user_id?: string | null
          store_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "delivery_occurrences_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      device_push_tokens: {
        Row: {
          app_build: string | null
          app_version: string | null
          courier_id: string | null
          created_at: string
          deactivated_at: string | null
          firebase_installation_id: string | null
          id: string
          is_active: boolean
          last_error_code: string | null
          last_failure_at: string | null
          last_seen_at: string | null
          platform: string
          store_id: string | null
          token: string
          token_refreshed_at: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          app_build?: string | null
          app_version?: string | null
          courier_id?: string | null
          created_at?: string
          deactivated_at?: string | null
          firebase_installation_id?: string | null
          id?: string
          is_active?: boolean
          last_error_code?: string | null
          last_failure_at?: string | null
          last_seen_at?: string | null
          platform?: string
          store_id?: string | null
          token: string
          token_refreshed_at?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          app_build?: string | null
          app_version?: string | null
          courier_id?: string | null
          created_at?: string
          deactivated_at?: string | null
          firebase_installation_id?: string | null
          id?: string
          is_active?: boolean
          last_error_code?: string | null
          last_failure_at?: string | null
          last_seen_at?: string | null
          platform?: string
          store_id?: string | null
          token?: string
          token_refreshed_at?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "device_push_tokens_courier_same_store_fk"
            columns: ["courier_id", "store_id"]
            isOneToOne: false
            referencedRelation: "courier_delivery_counts"
            referencedColumns: ["courier_id", "store_id"]
          },
          {
            foreignKeyName: "device_push_tokens_courier_same_store_fk"
            columns: ["courier_id", "store_id"]
            isOneToOne: false
            referencedRelation: "couriers"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "device_push_tokens_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      edge_rate_limits: {
        Row: {
          hits: number
          key: string
          updated_at: string
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          hits?: number
          key: string
          updated_at?: string
          window_started_at?: string
        }
        Update: {
          hits?: number
          key?: string
          updated_at?: string
          window_started_at?: string
        }
        Relationships: []
      }
      neighborhoods: {
        Row: {
          created_at: string
          delivery_fee: number
          eta_minutes: number
          id: string
          is_active: boolean
          is_archived: boolean
          min_order_amount: number | null
          name: string
          notes: string | null
          sort_order: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_fee?: number
          eta_minutes?: number
          id?: string
          is_active?: boolean
          is_archived?: boolean
          min_order_amount?: number | null
          name: string
          notes?: string | null
          sort_order?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          delivery_fee?: number
          eta_minutes?: number
          id?: string
          is_active?: boolean
          is_archived?: boolean
          min_order_amount?: number | null
          name?: string
          notes?: string | null
          sort_order?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "neighborhoods_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      option_groups: {
        Row: {
          allow_quantity: boolean
          archived_at: string | null
          configuration: NonNullable<Json>
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          is_archived: boolean
          is_required: boolean
          max_selections: number
          min_selections: number
          name: string
          portion_count: number | null
          price_effect: Database["public"]["Enums"]["option_group_price_effect"]
          pricing_strategy: Database["public"]["Enums"]["option_group_pricing_strategy"]
          role: string | null
          selection_type: Database["public"]["Enums"]["option_selection_type"]
          sort_order: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_quantity?: boolean
          archived_at?: string | null
          configuration?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_archived?: boolean
          is_required?: boolean
          max_selections?: number
          min_selections?: number
          name: string
          portion_count?: number | null
          price_effect?: Database["public"]["Enums"]["option_group_price_effect"]
          pricing_strategy?: Database["public"]["Enums"]["option_group_pricing_strategy"]
          role?: string | null
          selection_type?: Database["public"]["Enums"]["option_selection_type"]
          sort_order?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          allow_quantity?: boolean
          archived_at?: string | null
          configuration?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_archived?: boolean
          is_required?: boolean
          max_selections?: number
          min_selections?: number
          name?: string
          portion_count?: number | null
          price_effect?: Database["public"]["Enums"]["option_group_price_effect"]
          pricing_strategy?: Database["public"]["Enums"]["option_group_pricing_strategy"]
          role?: string | null
          selection_type?: Database["public"]["Enums"]["option_selection_type"]
          sort_order?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "option_groups_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      option_items: {
        Row: {
          additional_price: number
          archived_at: string | null
          created_at: string
          description: string | null
          id: string
          is_archived: boolean
          is_available: boolean
          max_quantity: number
          name: string
          option_group_id: string
          sort_order: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          additional_price?: number
          archived_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          is_available?: boolean
          max_quantity?: number
          name: string
          option_group_id: string
          sort_order?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          additional_price?: number
          archived_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          is_available?: boolean
          max_quantity?: number
          name?: string
          option_group_id?: string
          sort_order?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "option_items_group_same_store_fk"
            columns: ["option_group_id", "store_id"]
            isOneToOne: false
            referencedRelation: "option_groups"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "option_items_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      order_item_options: {
        Row: {
          additional_price: number
          created_at: string
          group_name: string
          id: string
          option_group_id: string | null
          option_item_id: string | null
          option_name: string
          order_item_id: string
          quantity: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          additional_price?: number
          created_at?: string
          group_name: string
          id?: string
          option_group_id?: string | null
          option_item_id?: string | null
          option_name: string
          order_item_id: string
          quantity?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          additional_price?: number
          created_at?: string
          group_name?: string
          id?: string
          option_group_id?: string | null
          option_item_id?: string | null
          option_name?: string
          order_item_id?: string
          quantity?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_item_options_group_same_store_fk"
            columns: ["option_group_id", "store_id"]
            isOneToOne: false
            referencedRelation: "option_groups"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "order_item_options_item_same_store_fk"
            columns: ["order_item_id", "store_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "order_item_options_option_same_store_fk"
            columns: ["option_item_id", "store_id"]
            isOneToOne: false
            referencedRelation: "option_items"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "order_item_options_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          discount_total: number
          id: string
          line_total: number
          notes: string | null
          options_total: number
          order_id: string
          pricing_unit: Database["public"]["Enums"]["pricing_unit"]
          product_id: string | null
          product_name: string
          promotion_id: string | null
          promotion_name: string | null
          promotion_snapshot: Json | null
          quantity: number
          sort_order: number
          store_id: string
          unit_price: number
          updated_at: string
          variant_id: string | null
          variant_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount_total?: number
          id?: string
          line_total: number
          notes?: string | null
          options_total?: number
          order_id: string
          pricing_unit?: Database["public"]["Enums"]["pricing_unit"]
          product_id?: string | null
          product_name: string
          promotion_id?: string | null
          promotion_name?: string | null
          promotion_snapshot?: Json | null
          quantity?: number
          sort_order?: number
          store_id: string
          unit_price: number
          updated_at?: string
          variant_id?: string | null
          variant_name?: string | null
        }
        Update: {
          created_at?: string
          discount_total?: number
          id?: string
          line_total?: number
          notes?: string | null
          options_total?: number
          order_id?: string
          pricing_unit?: Database["public"]["Enums"]["pricing_unit"]
          product_id?: string | null
          product_name?: string
          promotion_id?: string | null
          promotion_name?: string | null
          promotion_snapshot?: Json | null
          quantity?: number
          sort_order?: number
          store_id?: string
          unit_price?: number
          updated_at?: string
          variant_id?: string | null
          variant_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_same_store_fk"
            columns: ["order_id", "store_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "order_items_product_same_store_fk"
            columns: ["product_id", "store_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "order_items_promotion_fk"
            columns: ["promotion_id", "store_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "order_items_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_same_store_fk"
            columns: ["variant_id", "store_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id", "store_id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          action: string | null
          actor_courier_id: string | null
          actor_kind: string
          actor_user_id: string | null
          created_at: string
          customer_visible_message: string | null
          from_status: Database["public"]["Enums"]["order_status"] | null
          id: string
          internal_note: string | null
          order_id: string
          reason: string | null
          reason_code: string | null
          store_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          actor_courier_id?: string | null
          actor_kind?: string
          actor_user_id?: string | null
          created_at?: string
          customer_visible_message?: string | null
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          internal_note?: string | null
          order_id: string
          reason?: string | null
          reason_code?: string | null
          store_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          action?: string | null
          actor_courier_id?: string | null
          actor_kind?: string
          actor_user_id?: string | null
          created_at?: string
          customer_visible_message?: string | null
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          internal_note?: string | null
          order_id?: string
          reason?: string | null
          reason_code?: string | null
          store_id?: string
          to_status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_courier_same_store_fk"
            columns: ["actor_courier_id", "store_id"]
            isOneToOne: false
            referencedRelation: "courier_delivery_counts"
            referencedColumns: ["courier_id", "store_id"]
          },
          {
            foreignKeyName: "order_status_history_courier_same_store_fk"
            columns: ["actor_courier_id", "store_id"]
            isOneToOne: false
            referencedRelation: "couriers"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "order_status_history_order_same_store_fk"
            columns: ["order_id", "store_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "order_status_history_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      order_transition_reasons: {
        Row: {
          applies_cancel: boolean
          applies_reject: boolean
          code: string
          created_at: string
          internal_label: string
          is_active: boolean
          public_message: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applies_cancel?: boolean
          applies_reject?: boolean
          code: string
          created_at?: string
          internal_label: string
          is_active?: boolean
          public_message: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          applies_cancel?: boolean
          applies_reject?: boolean
          code?: string
          created_at?: string
          internal_label?: string
          is_active?: boolean
          public_message?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          accepted_at: string | null
          address_id: string | null
          address_snapshot: Json | null
          cancellation_reason: string | null
          catalog_pricing_finalized_at: string | null
          change_for: number | null
          created_at: string
          customer_id: string | null
          customer_name: string
          customer_notes: string | null
          customer_phone: string | null
          customer_phone_display: string | null
          customer_visible_message: string | null
          delivery_fee: number
          discount_total: number
          eta_minutes: number | null
          finished_at: string | null
          fulfillment: Database["public"]["Enums"]["fulfillment_type"]
          id: string
          idempotency_key: string | null
          internal_note: string | null
          items_subtotal: number
          minimum_order_amount: number
          neighborhood_id: string | null
          neighborhood_snapshot: string | null
          order_number: number
          paid_amount_cents: number | null
          paid_at: string | null
          payment_instructions: string | null
          payment_method_id: string | null
          payment_method_kind: string | null
          payment_method_label: string | null
          payment_needs_change: boolean
          payment_provider: string | null
          payment_status: string
          public_tracking_token: string | null
          ready_at: string | null
          reason_code: string | null
          refunded_amount_cents: number
          rejection_reason: string | null
          request_hash: string | null
          source: string
          status: Database["public"]["Enums"]["order_status"]
          store_id: string
          total_amount: number
          tracking_token_hash: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          address_id?: string | null
          address_snapshot?: Json | null
          cancellation_reason?: string | null
          catalog_pricing_finalized_at?: string | null
          change_for?: number | null
          created_at?: string
          customer_id?: string | null
          customer_name: string
          customer_notes?: string | null
          customer_phone?: string | null
          customer_phone_display?: string | null
          customer_visible_message?: string | null
          delivery_fee?: number
          discount_total?: number
          eta_minutes?: number | null
          finished_at?: string | null
          fulfillment: Database["public"]["Enums"]["fulfillment_type"]
          id?: string
          idempotency_key?: string | null
          internal_note?: string | null
          items_subtotal?: number
          minimum_order_amount?: number
          neighborhood_id?: string | null
          neighborhood_snapshot?: string | null
          order_number: number
          paid_amount_cents?: number | null
          paid_at?: string | null
          payment_instructions?: string | null
          payment_method_id?: string | null
          payment_method_kind?: string | null
          payment_method_label?: string | null
          payment_needs_change?: boolean
          payment_provider?: string | null
          payment_status?: string
          public_tracking_token?: string | null
          ready_at?: string | null
          reason_code?: string | null
          refunded_amount_cents?: number
          rejection_reason?: string | null
          request_hash?: string | null
          source?: string
          status?: Database["public"]["Enums"]["order_status"]
          store_id: string
          total_amount?: number
          tracking_token_hash?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          accepted_at?: string | null
          address_id?: string | null
          address_snapshot?: Json | null
          cancellation_reason?: string | null
          catalog_pricing_finalized_at?: string | null
          change_for?: number | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          customer_notes?: string | null
          customer_phone?: string | null
          customer_phone_display?: string | null
          customer_visible_message?: string | null
          delivery_fee?: number
          discount_total?: number
          eta_minutes?: number | null
          finished_at?: string | null
          fulfillment?: Database["public"]["Enums"]["fulfillment_type"]
          id?: string
          idempotency_key?: string | null
          internal_note?: string | null
          items_subtotal?: number
          minimum_order_amount?: number
          neighborhood_id?: string | null
          neighborhood_snapshot?: string | null
          order_number?: number
          paid_amount_cents?: number | null
          paid_at?: string | null
          payment_instructions?: string | null
          payment_method_id?: string | null
          payment_method_kind?: string | null
          payment_method_label?: string | null
          payment_needs_change?: boolean
          payment_provider?: string | null
          payment_status?: string
          public_tracking_token?: string | null
          ready_at?: string | null
          reason_code?: string | null
          refunded_amount_cents?: number
          rejection_reason?: string | null
          request_hash?: string | null
          source?: string
          status?: Database["public"]["Enums"]["order_status"]
          store_id?: string
          total_amount?: number
          tracking_token_hash?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_address_same_store_fk"
            columns: ["address_id", "store_id"]
            isOneToOne: false
            referencedRelation: "customer_addresses"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "orders_customer_same_store_fk"
            columns: ["customer_id", "store_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "orders_neighborhood_same_store_fk"
            columns: ["neighborhood_id", "store_id"]
            isOneToOne: false
            referencedRelation: "neighborhoods"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "orders_payment_method_same_store_fk"
            columns: ["payment_method_id", "store_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "orders_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_methods: {
        Row: {
          available_for_delivery: boolean
          available_for_pickup: boolean
          created_at: string
          id: string
          instructions: string | null
          is_active: boolean
          kind: Database["public"]["Enums"]["payment_method_kind"]
          label: string
          needs_change: boolean
          sort_order: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available_for_delivery?: boolean
          available_for_pickup?: boolean
          created_at?: string
          id?: string
          instructions?: string | null
          is_active?: boolean
          kind: Database["public"]["Enums"]["payment_method_kind"]
          label: string
          needs_change?: boolean
          sort_order?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          available_for_delivery?: boolean
          available_for_pickup?: boolean
          created_at?: string
          id?: string
          instructions?: string | null
          is_active?: boolean
          kind?: Database["public"]["Enums"]["payment_method_kind"]
          label?: string
          needs_change?: boolean
          sort_order?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_methods_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_prices: {
        Row: {
          amount_cents: number
          billing_interval: string
          created_at: string
          currency: string
          id: string
          is_active: boolean
          plan_id: string
          trial_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          billing_interval: string
          created_at?: string
          currency?: string
          id?: string
          is_active?: boolean
          plan_id: string
          trial_days?: number
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          billing_interval?: string
          created_at?: string
          currency?: string
          id?: string
          is_active?: boolean
          plan_id?: string
          trial_days?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_prices_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          code: string
          created_at: string
          description: string | null
          features: NonNullable<Json>
          id: string
          is_active: boolean
          max_couriers: number | null
          max_orders_month: number | null
          max_team_members: number | null
          monthly_price: number
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          max_couriers?: number | null
          max_orders_month?: number | null
          max_team_members?: number | null
          monthly_price?: number
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          max_couriers?: number | null
          max_orders_month?: number | null
          max_team_members?: number | null
          monthly_price?: number
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      product_category_placements: {
        Row: {
          category_id: string
          created_at: string
          product_id: string
          sort_order: number
          store_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          product_id: string
          sort_order?: number
          store_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          product_id?: string
          sort_order?: number
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_category_placements_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_category_placements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_category_placements_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      product_option_groups: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          is_active: boolean
          is_archived: boolean
          is_required: boolean | null
          max_selections: number | null
          min_selections: number | null
          option_group_id: string
          product_id: string
          sort_order: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_archived?: boolean
          is_required?: boolean | null
          max_selections?: number | null
          min_selections?: number | null
          option_group_id: string
          product_id: string
          sort_order?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_archived?: boolean
          is_required?: boolean | null
          max_selections?: number | null
          min_selections?: number | null
          option_group_id?: string
          product_id?: string
          sort_order?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_option_groups_group_same_store_fk"
            columns: ["option_group_id", "store_id"]
            isOneToOne: false
            referencedRelation: "option_groups"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "product_option_groups_product_same_store_fk"
            columns: ["product_id", "store_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "product_option_groups_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variant_option_item_prices: {
        Row: {
          created_at: string
          id: string
          option_item_id: string
          price: number
          product_id: string
          product_variant_id: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          option_item_id: string
          price: number
          product_id: string
          product_variant_id: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          option_item_id?: string
          price?: number
          product_id?: string
          product_variant_id?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pvoip_item_fk"
            columns: ["option_item_id", "store_id"]
            isOneToOne: false
            referencedRelation: "option_items"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "pvoip_product_fk"
            columns: ["product_id", "store_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "pvoip_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pvoip_variant_fk"
            columns: ["product_variant_id", "store_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id", "store_id"]
          },
        ]
      }
      product_variants: {
        Row: {
          archived_at: string | null
          created_at: string
          flavor_parts: number | null
          id: string
          is_archived: boolean
          is_available: boolean
          is_default: boolean
          max_flavors: number | null
          name: string
          package_quantity: number | null
          package_unit: Database["public"]["Enums"]["measurement_unit"] | null
          price: number
          product_id: string
          sku: string | null
          sort_order: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          flavor_parts?: number | null
          id?: string
          is_archived?: boolean
          is_available?: boolean
          is_default?: boolean
          max_flavors?: number | null
          name: string
          package_quantity?: number | null
          package_unit?: Database["public"]["Enums"]["measurement_unit"] | null
          price: number
          product_id: string
          sku?: string | null
          sort_order?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          flavor_parts?: number | null
          id?: string
          is_archived?: boolean
          is_available?: boolean
          is_default?: boolean
          max_flavors?: number | null
          name?: string
          package_quantity?: number | null
          package_unit?: Database["public"]["Enums"]["measurement_unit"] | null
          price?: number
          product_id?: string
          sku?: string | null
          sort_order?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_same_store_fk"
            columns: ["product_id", "store_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "product_variants_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          allows_notes: boolean
          archived_at: string | null
          available_from: string | null
          available_to: string | null
          available_weekdays: number[] | null
          base_price: number
          capabilities: NonNullable<Json>
          category_id: string
          cost_updated_at: string | null
          created_at: string
          description: string | null
          engine_version: number
          has_variants: boolean
          id: string
          image_path: string | null
          image_url: string | null
          is_archived: boolean
          is_available: boolean
          is_featured: boolean
          is_sold_out: boolean
          low_stock_threshold: number
          max_quantity: number | null
          measurement_unit: Database["public"]["Enums"]["measurement_unit"]
          minimum_quantity: number
          name: string
          pricing_rules: NonNullable<Json>
          pricing_unit: Database["public"]["Enums"]["pricing_unit"]
          product_type: string
          quantity_step: number
          sale_mode: Database["public"]["Enums"]["product_sale_mode"]
          search_aliases: string[]
          sort_order: number
          stock_quantity: number | null
          store_id: string
          unit_cost: number | null
          unit_label: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allows_notes?: boolean
          archived_at?: string | null
          available_from?: string | null
          available_to?: string | null
          available_weekdays?: number[] | null
          base_price?: number
          capabilities?: NonNullable<Json>
          category_id: string
          cost_updated_at?: string | null
          created_at?: string
          description?: string | null
          engine_version?: number
          has_variants?: boolean
          id?: string
          image_path?: string | null
          image_url?: string | null
          is_archived?: boolean
          is_available?: boolean
          is_featured?: boolean
          is_sold_out?: boolean
          low_stock_threshold?: number
          max_quantity?: number | null
          measurement_unit?: Database["public"]["Enums"]["measurement_unit"]
          minimum_quantity?: number
          name: string
          pricing_rules?: NonNullable<Json>
          pricing_unit?: Database["public"]["Enums"]["pricing_unit"]
          product_type?: string
          quantity_step?: number
          sale_mode?: Database["public"]["Enums"]["product_sale_mode"]
          search_aliases?: string[]
          sort_order?: number
          stock_quantity?: number | null
          store_id: string
          unit_cost?: number | null
          unit_label?: string | null
          updated_at?: string
        }
        Update: {
          allows_notes?: boolean
          archived_at?: string | null
          available_from?: string | null
          available_to?: string | null
          available_weekdays?: number[] | null
          base_price?: number
          capabilities?: NonNullable<Json>
          category_id?: string
          cost_updated_at?: string | null
          created_at?: string
          description?: string | null
          engine_version?: number
          has_variants?: boolean
          id?: string
          image_path?: string | null
          image_url?: string | null
          is_archived?: boolean
          is_available?: boolean
          is_featured?: boolean
          is_sold_out?: boolean
          low_stock_threshold?: number
          max_quantity?: number | null
          measurement_unit?: Database["public"]["Enums"]["measurement_unit"]
          minimum_quantity?: number
          name?: string
          pricing_rules?: NonNullable<Json>
          pricing_unit?: Database["public"]["Enums"]["pricing_unit"]
          product_type?: string
          quantity_step?: number
          sale_mode?: Database["public"]["Enums"]["product_sale_mode"]
          search_aliases?: string[]
          sort_order?: number
          stock_quantity?: number | null
          store_id?: string
          unit_cost?: number | null
          unit_label?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_same_store_fk"
            columns: ["category_id", "store_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "products_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_service_orders: {
        Row: {
          cancelled_at: string | null
          checkout_url: string | null
          currency: string
          delivered_at: string | null
          id: string
          in_progress_at: string | null
          notes: string | null
          paid_at: string | null
          price_cents: number | null
          requested_at: string
          requested_by: string
          service_id: string
          status: string
          store_id: string
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          checkout_url?: string | null
          currency?: string
          delivered_at?: string | null
          id?: string
          in_progress_at?: string | null
          notes?: string | null
          paid_at?: string | null
          price_cents?: number | null
          requested_at?: string
          requested_by: string
          service_id: string
          status?: string
          store_id: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          updated_at?: string
        }
        Update: {
          cancelled_at?: string | null
          checkout_url?: string | null
          currency?: string
          delivered_at?: string | null
          id?: string
          in_progress_at?: string | null
          notes?: string | null
          paid_at?: string | null
          price_cents?: number | null
          requested_at?: string
          requested_by?: string
          service_id?: string
          status?: string
          store_id?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_service_orders_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "professional_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_service_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_services: {
        Row: {
          code: string
          created_at: string
          currency: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          price_cents: number | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          price_cents?: number | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          price_cents?: number | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      promotions: {
        Row: {
          category_id: string | null
          created_at: string
          description: string | null
          ends_at: string | null
          id: string
          is_active: boolean
          is_archived: boolean
          kind: Database["public"]["Enums"]["promotion_type"]
          max_discount_amount: number | null
          name: string
          product_id: string | null
          starts_at: string | null
          store_id: string
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          is_archived?: boolean
          kind: Database["public"]["Enums"]["promotion_type"]
          max_discount_amount?: number | null
          name: string
          product_id?: string | null
          starts_at?: string | null
          store_id: string
          updated_at?: string
          value: number
        }
        Update: {
          category_id?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          is_archived?: boolean
          kind?: Database["public"]["Enums"]["promotion_type"]
          max_discount_amount?: number | null
          name?: string
          product_id?: string | null
          starts_at?: string | null
          store_id?: string
          updated_at?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "promotions_category_same_store_fk"
            columns: ["category_id", "store_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "promotions_product_same_store_fk"
            columns: ["product_id", "store_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "store_id"]
          },
          {
            foreignKeyName: "promotions_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_addon_subscriptions: {
        Row: {
          activated_at: string | null
          addon_id: string
          addon_price_id: string | null
          billing_interval: string | null
          billing_provider: string | null
          cancel_at_period_end: boolean
          cancelled_at: string | null
          complimentary_reason: string | null
          complimentary_until: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          grace_until: string | null
          id: string
          provider_customer_id: string | null
          provider_item_id: string | null
          provider_status: string | null
          provider_subscription_id: string | null
          provider_synced_at: string | null
          status: string
          store_id: string
          trial_ends_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          addon_id: string
          addon_price_id?: string | null
          billing_interval?: string | null
          billing_provider?: string | null
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          complimentary_reason?: string | null
          complimentary_until?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          grace_until?: string | null
          id?: string
          provider_customer_id?: string | null
          provider_item_id?: string | null
          provider_status?: string | null
          provider_subscription_id?: string | null
          provider_synced_at?: string | null
          status?: string
          store_id: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          addon_id?: string
          addon_price_id?: string | null
          billing_interval?: string | null
          billing_provider?: string | null
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          complimentary_reason?: string | null
          complimentary_until?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          grace_until?: string | null
          id?: string
          provider_customer_id?: string | null
          provider_item_id?: string | null
          provider_status?: string | null
          provider_subscription_id?: string | null
          provider_synced_at?: string | null
          status?: string
          store_id?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_addon_subscriptions_addon_id_fkey"
            columns: ["addon_id"]
            isOneToOne: false
            referencedRelation: "addon_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_addon_subscriptions_addon_price_matches_addon_fk"
            columns: ["addon_price_id", "addon_id"]
            isOneToOne: false
            referencedRelation: "addon_prices"
            referencedColumns: ["id", "addon_id"]
          },
          {
            foreignKeyName: "store_addon_subscriptions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_automation_rules: {
        Row: {
          action_code: string
          config: NonNullable<Json>
          created_at: string
          created_by: string | null
          event_code: string
          id: string
          is_enabled: boolean
          name: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_code?: string
          config?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          event_code: string
          id?: string
          is_enabled?: boolean
          name: string
          store_id: string
          updated_at?: string
        }
        Update: {
          action_code?: string
          config?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          event_code?: string
          id?: string
          is_enabled?: boolean
          name?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_automation_rules_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_delivery_pricing_settings: {
        Row: {
          created_at: string
          fixed_eta_minutes: number | null
          fixed_fee: number
          fixed_min_order_amount: number | null
          mode: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fixed_eta_minutes?: number | null
          fixed_fee?: number
          fixed_min_order_amount?: number | null
          mode?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          fixed_eta_minutes?: number | null
          fixed_fee?: number
          fixed_min_order_amount?: number | null
          mode?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_delivery_pricing_settings_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_delivery_radius_bands: {
        Row: {
          created_at: string
          delivery_fee: number
          eta_minutes: number | null
          id: string
          is_active: boolean
          max_distance_km: number
          min_order_amount: number | null
          sort_order: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_fee: number
          eta_minutes?: number | null
          id?: string
          is_active?: boolean
          max_distance_km: number
          min_order_amount?: number | null
          sort_order?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          delivery_fee?: number
          eta_minutes?: number | null
          id?: string
          is_active?: boolean
          max_distance_km?: number
          min_order_amount?: number | null
          sort_order?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_delivery_radius_bands_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_entitlements: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          ends_at: string | null
          feature_code: string
          granted_by: string | null
          id: string
          is_enabled: boolean
          limit_value: number | null
          source_key: string
          source_type: string
          starts_at: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          created_at?: string
          ends_at?: string | null
          feature_code: string
          granted_by?: string | null
          id?: string
          is_enabled?: boolean
          limit_value?: number | null
          source_key?: string
          source_type?: string
          starts_at?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          ends_at?: string | null
          feature_code?: string
          granted_by?: string | null
          id?: string
          is_enabled?: boolean
          limit_value?: number | null
          source_key?: string
          source_type?: string
          starts_at?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_entitlements_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_hours: {
        Row: {
          closes_at: string
          created_at: string
          id: string
          is_active: boolean
          opens_at: string
          store_id: string
          updated_at: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          closes_at: string
          created_at?: string
          id?: string
          is_active?: boolean
          opens_at: string
          store_id: string
          updated_at?: string
          weekday: number
        }
        Update: {
          closes_at?: string
          created_at?: string
          id?: string
          is_active?: boolean
          opens_at?: string
          store_id?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "store_hours_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_marketing_campaigns: {
        Row: {
          audience: string
          channel: string
          created_at: string
          created_by: string | null
          id: string
          message: string
          name: string
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          message: string
          name: string
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          audience?: string
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          message?: string
          name?: string
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_marketing_campaigns_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_message_templates: {
        Row: {
          body: string
          channel: string
          code: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          provider_category: string | null
          provider_language: string
          provider_rejection_reason: string | null
          provider_status: string
          provider_status_updated_at: string | null
          provider_submission_error: string | null
          provider_submitted_at: string | null
          provider_synced_at: string | null
          provider_template_id: string | null
          provider_template_name: string | null
          purpose: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          channel?: string
          code: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          provider_category?: string | null
          provider_language?: string
          provider_rejection_reason?: string | null
          provider_status?: string
          provider_status_updated_at?: string | null
          provider_submission_error?: string | null
          provider_submitted_at?: string | null
          provider_synced_at?: string | null
          provider_template_id?: string | null
          provider_template_name?: string | null
          purpose?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          body?: string
          channel?: string
          code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          provider_category?: string | null
          provider_language?: string
          provider_rejection_reason?: string | null
          provider_status?: string
          provider_status_updated_at?: string | null
          provider_submission_error?: string | null
          provider_submitted_at?: string | null
          provider_synced_at?: string | null
          provider_template_id?: string | null
          provider_template_name?: string | null
          purpose?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_message_templates_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_order_realtime_events: {
        Row: {
          created_at: string
          entity_id: string | null
          entity_type: string
          event_type: string
          expires_at: string
          id: string
          order_id: string | null
          status_version: number
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          event_type: string
          expires_at?: string
          id?: string
          order_id?: string | null
          status_version?: number
          store_id: string
        }
        Update: {
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          event_type?: string
          expires_at?: string
          id?: string
          order_id?: string | null
          status_version?: number
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_order_realtime_events_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_other_profile_requests: {
        Row: {
          admin_notes: string | null
          business_type_label: string
          first_seen_at: string
          id: string
          last_seen_at: string
          mapped_profile_code: string | null
          normalized_label: string
          selection_count: number
          source: string
          status: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          business_type_label: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          mapped_profile_code?: string | null
          normalized_label: string
          selection_count?: number
          source?: string
          status?: string
          store_id: string
        }
        Update: {
          admin_notes?: string | null
          business_type_label?: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          mapped_profile_code?: string | null
          normalized_label?: string
          selection_count?: number
          source?: string
          status?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_other_profile_requests_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_provisioning_intents: {
        Row: {
          created_at: string
          failure_reason: string | null
          id: string
          idempotency_key: string
          origin: string
          owner_user_id: string | null
          request_hash: string
          requested_by: string | null
          status: string
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          failure_reason?: string | null
          id?: string
          idempotency_key: string
          origin?: string
          owner_user_id?: string | null
          request_hash: string
          requested_by?: string | null
          status?: string
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          failure_reason?: string | null
          id?: string
          idempotency_key?: string
          origin?: string
          owner_user_id?: string | null
          request_hash?: string
          requested_by?: string | null
          status?: string
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_provisioning_intents_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_reviews: {
        Row: {
          comment: string | null
          created_at: string
          customer_id: string | null
          delivery_rating: number | null
          food_rating: number | null
          fulfillment: Database["public"]["Enums"]["fulfillment_type"]
          id: string
          is_visible: boolean
          merchant_reply: string | null
          order_id: string
          overall_rating: number
          replied_at: string | null
          replied_by: string | null
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          customer_id?: string | null
          delivery_rating?: number | null
          food_rating?: number | null
          fulfillment: Database["public"]["Enums"]["fulfillment_type"]
          id?: string
          is_visible?: boolean
          merchant_reply?: string | null
          order_id: string
          overall_rating: number
          replied_at?: string | null
          replied_by?: string | null
          store_id: string
          updated_at?: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          customer_id?: string | null
          delivery_rating?: number | null
          food_rating?: number | null
          fulfillment?: Database["public"]["Enums"]["fulfillment_type"]
          id?: string
          is_visible?: boolean
          merchant_reply?: string | null
          order_id?: string
          overall_rating?: number
          replied_at?: string | null
          replied_by?: string | null
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_reviews_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_reviews_replied_by_fkey"
            columns: ["replied_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_reviews_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_settings: {
        Row: {
          auto_open_by_hours: boolean
          brand_accent: string
          brand_primary: string
          closed_message: string | null
          courier_can_accept: boolean
          cover_path: string | null
          cover_url: string | null
          created_at: string
          default_prep_minutes: number
          description: string | null
          logo_path: string | null
          logo_url: string | null
          manual_override_open: boolean | null
          manual_pix_key: string | null
          manual_pix_key_type: string | null
          min_order_amount: number
          online_payment_terms_accepted_at: string | null
          online_payments_enabled: boolean
          sound_alert_enabled: boolean
          store_id: string
          theme_tokens: NonNullable<Json>
          updated_at: string
          welcome_message: string | null
        }
        ComputedFields: never
        Insert: {
          auto_open_by_hours?: boolean
          brand_accent?: string
          brand_primary?: string
          closed_message?: string | null
          courier_can_accept?: boolean
          cover_path?: string | null
          cover_url?: string | null
          created_at?: string
          default_prep_minutes?: number
          description?: string | null
          logo_path?: string | null
          logo_url?: string | null
          manual_override_open?: boolean | null
          manual_pix_key?: string | null
          manual_pix_key_type?: string | null
          min_order_amount?: number
          online_payment_terms_accepted_at?: string | null
          online_payments_enabled?: boolean
          sound_alert_enabled?: boolean
          store_id: string
          theme_tokens?: NonNullable<Json>
          updated_at?: string
          welcome_message?: string | null
        }
        Update: {
          auto_open_by_hours?: boolean
          brand_accent?: string
          brand_primary?: string
          closed_message?: string | null
          courier_can_accept?: boolean
          cover_path?: string | null
          cover_url?: string | null
          created_at?: string
          default_prep_minutes?: number
          description?: string | null
          logo_path?: string | null
          logo_url?: string | null
          manual_override_open?: boolean | null
          manual_pix_key?: string | null
          manual_pix_key_type?: string | null
          min_order_amount?: number
          online_payment_terms_accepted_at?: string | null
          online_payments_enabled?: boolean
          sound_alert_enabled?: boolean
          store_id?: string
          theme_tokens?: NonNullable<Json>
          updated_at?: string
          welcome_message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_settings_store_fk"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_subscriptions: {
        Row: {
          billing_interval: string | null
          billing_provider: string | null
          cancel_at_period_end: boolean
          cancelled_at: string | null
          complimentary_granted_at: string | null
          complimentary_granted_by: string | null
          complimentary_reason: string | null
          complimentary_until: string | null
          created_at: string
          current_period_end: string | null
          current_period_end_at: string | null
          current_period_start_at: string | null
          delinquent_since: string | null
          discount_amount: number
          due_day: number
          grace_days: number
          grace_until: string | null
          id: string
          last_invoice_id: string | null
          last_invoice_status: string | null
          last_payment_failure_at: string | null
          monthly_price: number
          notes: string | null
          pending_plan_id: string | null
          pending_plan_price_id: string | null
          plan_change_effective_at: string | null
          plan_id: string
          plan_price_id: string | null
          provider_customer_id: string | null
          provider_event_created: number | null
          provider_item_id: string | null
          provider_plan_id: string | null
          provider_schedule_id: string | null
          provider_status: string | null
          provider_subscription_id: string | null
          provider_synced_at: string | null
          started_at: string
          status: Database["public"]["Enums"]["subscription_status"]
          store_id: string
          trial_ends_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_interval?: string | null
          billing_provider?: string | null
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          complimentary_granted_at?: string | null
          complimentary_granted_by?: string | null
          complimentary_reason?: string | null
          complimentary_until?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_end_at?: string | null
          current_period_start_at?: string | null
          delinquent_since?: string | null
          discount_amount?: number
          due_day?: number
          grace_days?: number
          grace_until?: string | null
          id?: string
          last_invoice_id?: string | null
          last_invoice_status?: string | null
          last_payment_failure_at?: string | null
          monthly_price?: number
          notes?: string | null
          pending_plan_id?: string | null
          pending_plan_price_id?: string | null
          plan_change_effective_at?: string | null
          plan_id: string
          plan_price_id?: string | null
          provider_customer_id?: string | null
          provider_event_created?: number | null
          provider_item_id?: string | null
          provider_plan_id?: string | null
          provider_schedule_id?: string | null
          provider_status?: string | null
          provider_subscription_id?: string | null
          provider_synced_at?: string | null
          started_at?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          store_id: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          billing_interval?: string | null
          billing_provider?: string | null
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          complimentary_granted_at?: string | null
          complimentary_granted_by?: string | null
          complimentary_reason?: string | null
          complimentary_until?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_end_at?: string | null
          current_period_start_at?: string | null
          delinquent_since?: string | null
          discount_amount?: number
          due_day?: number
          grace_days?: number
          grace_until?: string | null
          id?: string
          last_invoice_id?: string | null
          last_invoice_status?: string | null
          last_payment_failure_at?: string | null
          monthly_price?: number
          notes?: string | null
          pending_plan_id?: string | null
          pending_plan_price_id?: string | null
          plan_change_effective_at?: string | null
          plan_id?: string
          plan_price_id?: string | null
          provider_customer_id?: string | null
          provider_event_created?: number | null
          provider_item_id?: string | null
          provider_plan_id?: string | null
          provider_schedule_id?: string | null
          provider_status?: string | null
          provider_subscription_id?: string | null
          provider_synced_at?: string | null
          started_at?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          store_id?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_subscriptions_pending_plan_id_fkey"
            columns: ["pending_plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_subscriptions_pending_plan_price_id_fkey"
            columns: ["pending_plan_price_id"]
            isOneToOne: false
            referencedRelation: "plan_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_subscriptions_plan_fk"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_subscriptions_plan_price_id_fkey"
            columns: ["plan_price_id"]
            isOneToOne: false
            referencedRelation: "plan_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_subscriptions_store_fk"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_support_messages: {
        Row: {
          author_kind: string
          author_user_id: string | null
          body: string
          created_at: string
          id: string
          store_id: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          author_kind: string
          author_user_id?: string | null
          body: string
          created_at?: string
          id?: string
          store_id: string
          ticket_id: string
        }
        Update: {
          author_kind?: string
          author_user_id?: string | null
          body?: string
          created_at?: string
          id?: string
          store_id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_support_messages_author_user_id_fkey"
            columns: ["author_user_id"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_support_messages_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "store_support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      store_support_tickets: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          id: string
          last_message_at: string
          priority: string
          resolved_at: string | null
          status: string
          store_id: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          created_by?: string | null
          id?: string
          last_message_at?: string
          priority?: string
          resolved_at?: string | null
          status?: string
          store_id: string
          subject: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          last_message_at?: string
          priority?: string
          resolved_at?: string | null
          status?: string
          store_id?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_support_tickets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_support_tickets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          accepts_delivery: boolean
          accepts_pickup: boolean
          address_complement: string | null
          address_line: string | null
          address_number: string | null
          category_profile_id: string | null
          city: string
          courier_acceptance_required: boolean
          created_at: string
          document: string | null
          email: string | null
          id: string
          latitude: number | null
          legal_name: string | null
          location_accuracy_meters: number | null
          location_source: string
          location_verified_at: string | null
          longitude: number | null
          name: string
          neighborhood: string | null
          phone: string | null
          postal_code: string | null
          segment: string | null
          slug: string
          state: string
          status: Database["public"]["Enums"]["store_status"]
          street: string | null
          timezone: string
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          accepts_delivery?: boolean
          accepts_pickup?: boolean
          address_complement?: string | null
          address_line?: string | null
          address_number?: string | null
          category_profile_id?: string | null
          city?: string
          courier_acceptance_required?: boolean
          created_at?: string
          document?: string | null
          email?: string | null
          id?: string
          latitude?: number | null
          legal_name?: string | null
          location_accuracy_meters?: number | null
          location_source?: string
          location_verified_at?: string | null
          longitude?: number | null
          name: string
          neighborhood?: string | null
          phone?: string | null
          postal_code?: string | null
          segment?: string | null
          slug: string
          state?: string
          status?: Database["public"]["Enums"]["store_status"]
          street?: string | null
          timezone?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          accepts_delivery?: boolean
          accepts_pickup?: boolean
          address_complement?: string | null
          address_line?: string | null
          address_number?: string | null
          category_profile_id?: string | null
          city?: string
          courier_acceptance_required?: boolean
          created_at?: string
          document?: string | null
          email?: string | null
          id?: string
          latitude?: number | null
          legal_name?: string | null
          location_accuracy_meters?: number | null
          location_source?: string
          location_verified_at?: string | null
          longitude?: number | null
          name?: string
          neighborhood?: string | null
          phone?: string | null
          postal_code?: string | null
          segment?: string | null
          slug?: string
          state?: string
          status?: Database["public"]["Enums"]["store_status"]
          street?: string | null
          timezone?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stores_category_profile_id_fkey"
            columns: ["category_profile_id"]
            isOneToOne: false
            referencedRelation: "category_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_payments: {
        Row: {
          amount: number
          amount_cents: number | null
          billing_interval: string | null
          created_at: string
          currency: string
          due_at: string | null
          external_reference: string | null
          id: string
          method_note: string | null
          notes: string | null
          paid_at: string | null
          provider: string | null
          provider_event_key: string | null
          provider_invoice_id: string | null
          provider_payment_id: string | null
          provider_status: string | null
          reference_month: string
          registered_by: string | null
          status: Database["public"]["Enums"]["subscription_payment_status"]
          store_id: string
          subscription_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          amount_cents?: number | null
          billing_interval?: string | null
          created_at?: string
          currency?: string
          due_at?: string | null
          external_reference?: string | null
          id?: string
          method_note?: string | null
          notes?: string | null
          paid_at?: string | null
          provider?: string | null
          provider_event_key?: string | null
          provider_invoice_id?: string | null
          provider_payment_id?: string | null
          provider_status?: string | null
          reference_month: string
          registered_by?: string | null
          status?: Database["public"]["Enums"]["subscription_payment_status"]
          store_id: string
          subscription_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          amount_cents?: number | null
          billing_interval?: string | null
          created_at?: string
          currency?: string
          due_at?: string | null
          external_reference?: string | null
          id?: string
          method_note?: string | null
          notes?: string | null
          paid_at?: string | null
          provider?: string | null
          provider_event_key?: string | null
          provider_invoice_id?: string | null
          provider_payment_id?: string | null
          provider_status?: string | null
          reference_month?: string
          registered_by?: string | null
          status?: Database["public"]["Enums"]["subscription_payment_status"]
          store_id?: string
          subscription_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_payments_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_subscription_same_store_fk"
            columns: ["subscription_id", "store_id"]
            isOneToOne: false
            referencedRelation: "store_subscriptions"
            referencedColumns: ["id", "store_id"]
          },
        ]
      }
      user_profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          full_name: string | null
          id: string
          is_active: boolean
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          full_name?: string | null
          id: string
          is_active?: boolean
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          full_name?: string | null
          id?: string
          is_active?: boolean
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          role: Database["public"]["Enums"]["app_role"]
          store_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          role: Database["public"]["Enums"]["app_role"]
          store_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          store_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      courier_delivery_counts: {
        Row: {
          completed_deliveries: number | null
          courier_id: string | null
          store_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "couriers_store_fk"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_my_delivery_assignment: {
        Args: {
          _delivery_id: string
          _expected_version: number
          _idempotency_key: string
        }
        Returns: Json
      }
      accept_store_order: {
        Args: {
          _expected_version: number
          _internal_note?: string
          _order_id: string
          _store_id: string
        }
        Returns: Json
      }
      activate_store_courier: {
        Args: {
          _courier_id: string
          _expected_version: number
          _store_id: string
        }
        Returns: Json
      }
      admin_get_billing_provider_readiness: {
        Args: { _environment?: string; _provider?: string }
        Returns: Json
      }
      admin_get_store_support_ticket: {
        Args: { _ticket_id: string }
        Returns: Json
      }
      admin_list_addon_offers: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_list_category_profiles: {
        Args: Record<PropertyKey, never>
        Returns: {
          code: string
          created_at: string
          default_banner_url: string | null
          default_capabilities: NonNullable<Json>
          description: string | null
          icon: string | null
          id: string
          is_active: boolean
          name: string
          product_templates: NonNullable<Json>
          sort_order: number
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "category_profiles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_list_other_profile_demand: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_list_payment_exception_tasks: {
        Args: { _limit?: number; _offset?: number; _status?: string }
        Returns: Json
      }
      admin_list_professional_service_orders: {
        Args: { _status?: string }
        Returns: Json
      }
      admin_list_professional_services: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_list_store_support_tickets: {
        Args: { _limit?: number; _offset?: number; _status?: string }
        Returns: Json
      }
      admin_reactivate_store: {
        Args: { _store_id: string }
        Returns: undefined
      }
      admin_reply_store_support_ticket: {
        Args: { _message: string; _status?: string; _ticket_id: string }
        Returns: Json
      }
      admin_review_payment_exception_task: {
        Args: { _note?: string; _task_id: string }
        Returns: Json
      }
      admin_save_category_profile: {
        Args: {
          _active: boolean
          _capabilities: Json
          _code: string
          _description: string
          _icon: string
          _id: string
          _name: string
          _sort_order: number
          _templates: Json
        }
        Returns: string
      }
      admin_suspend_store: {
        Args: { _reason: string; _store_id: string }
        Returns: undefined
      }
      admin_update_addon_catalog: {
        Args: {
          _addon_id: string
          _availability_status: string
          _is_active: boolean
        }
        Returns: Json
      }
      admin_update_professional_service: {
        Args: {
          _is_active?: boolean
          _price_cents: number
          _service_id: string
        }
        Returns: Json
      }
      admin_update_professional_service_order_status: {
        Args: { _order_id: string; _status: string }
        Returns: Json
      }
      admin_upsert_addon_price: {
        Args: {
          _addon_id: string
          _amount_cents: number
          _billing_interval: string
          _hard_limit_units?: number
          _included_units?: number
          _is_active?: boolean
          _metering_metric_code?: string
          _overage_unit_amount_micros?: number
          _trial_days?: number
        }
        Returns: Json
      }
      apply_catalog_starter_template: {
        Args: { _profile_code: string; _store_id: string }
        Returns: Json
      }
      apply_catalog_starter_template_v2: {
        Args: {
          _other_label?: string
          _profile_code: string
          _store_id: string
        }
        Returns: Json
      }
      apply_meta_whatsapp_message_status: {
        Args: {
          _error_code?: string
          _error_message?: string
          _event_at: string
          _metadata?: Json
          _provider_message_id: string
          _status: string
        }
        Returns: boolean
      }
      apply_meta_whatsapp_template_snapshot: {
        Args: {
          _category: string
          _language: string
          _provider_template_id: string
          _reason?: string
          _status: string
          _template_name: string
          _waba_id: string
        }
        Returns: number
      }
      apply_meta_whatsapp_template_status: {
        Args: {
          _event: string
          _language: string
          _provider_template_id: string
          _reason?: string
          _template_name: string
          _waba_id: string
        }
        Returns: number
      }
      apply_onboarding_store_profile: {
        Args: {
          _other_label?: string
          _profile_code: string
          _source?: string
          _store_id: string
        }
        Returns: Json
      }
      archive_catalog_category: {
        Args: {
          _archived: boolean
          _expected_updated_at?: string
          _id: string
          _store_id: string
        }
        Returns: Json
      }
      archive_catalog_product: {
        Args: {
          _archived: boolean
          _expected_updated_at?: string
          _id: string
          _store_id: string
        }
        Returns: Json
      }
      archive_catalog_promotion: {
        Args: { _expected_updated_at?: string; _id: string; _store_id: string }
        Returns: Json
      }
      archive_option_group: {
        Args: {
          _archived: boolean
          _expected_updated_at?: string
          _id: string
          _store_id: string
        }
        Returns: Json
      }
      archive_option_item: {
        Args: {
          _archived: boolean
          _expected_updated_at?: string
          _id: string
          _store_id: string
        }
        Returns: Json
      }
      archive_product_variant: {
        Args: {
          _archived: boolean
          _expected_updated_at?: string
          _id: string
          _store_id: string
        }
        Returns: Json
      }
      archive_store_neighborhood: {
        Args: { _archived: boolean; _id: string; _store_id: string }
        Returns: Json
      }
      assign_delivery_courier: {
        Args: {
          _courier_id: string
          _expected_delivery_version: number
          _internal_note?: string
          _order_id: string
          _store_id: string
        }
        Returns: Json
      }
      attach_option_group_to_product: {
        Args: {
          _option_group_id: string
          _product_id: string
          _store_id: string
        }
        Returns: Json
      }
      authorize_courier_reset: {
        Args: { _actor_user_id: string; _courier_id: string }
        Returns: {
          auth_user_id: string
          identity_id: string
          store_id: string
        }[]
      }
      backend_cancel_smart_delivery_job: {
        Args: { _job_id: string; _reason: string; _worker_id: string }
        Returns: boolean
      }
      backend_check_smart_delivery_usage: {
        Args: { _metric_code: string; _quantity?: number; _store_id: string }
        Returns: boolean
      }
      backend_claim_due_payout_request: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      backend_claim_next_push_message: {
        Args: { _provider?: string }
        Returns: Json
      }
      backend_claim_smart_delivery_jobs: {
        Args: { _limit?: number; _worker_id: string }
        Returns: Json
      }
      backend_clear_pending_plan_change: {
        Args: { _store_id: string }
        Returns: boolean
      }
      backend_complete_professional_service_payment: {
        Args: {
          _amount_total: number
          _checkout_session_id: string
          _currency: string
          _event_id: string
          _order_id: string
          _payment_intent_id: string
        }
        Returns: Json
      }
      backend_complete_push_message: {
        Args: { _message_id: string; _provider_message_id: string }
        Returns: boolean
      }
      backend_complete_smart_delivery_geocode_job: {
        Args: {
          _job_id: string
          _latitude: number
          _longitude: number
          _place_id: string
          _precision: string
          _request_id: string
          _worker_id: string
        }
        Returns: boolean
      }
      backend_complete_smart_delivery_route_job: {
        Args: {
          _distance_meters: number
          _duration_seconds: number
          _job_id: string
          _request_id: string
          _travel_mode: string
          _worker_id: string
        }
        Returns: boolean
      }
      backend_expire_stripe_order_checkout: {
        Args: {
          _checkout_session_id: string
          _event_id?: string
          _order_id: string
        }
        Returns: Json
      }
      backend_fail_push_message: {
        Args: {
          _deactivate_token?: boolean
          _error_code: string
          _error_detail: string
          _message_id: string
          _retry_after_seconds?: number
          _retryable?: boolean
        }
        Returns: boolean
      }
      backend_fail_smart_delivery_job: {
        Args: {
          _error_code: string
          _error_message: string
          _job_id: string
          _retriable: boolean
          _retry_after_seconds?: number
          _worker_id: string
        }
        Returns: boolean
      }
      backend_get_cached_route_estimate: {
        Args: { _cache_key: string; _provider: string; _store_id: string }
        Returns: Json
      }
      backend_get_order_stripe_checkout_context: {
        Args: { _order_id: string; _tracking_token: string }
        Returns: Json
      }
      backend_get_order_stripe_payment_context: {
        Args: { _order_id: string; _tracking_token: string }
        Returns: Json
      }
      backend_get_plan_checkout_attempt: {
        Args: { _attempt_id: string }
        Returns: Json
      }
      backend_get_plan_lifecycle_context: {
        Args: {
          _actor_user_id: string
          _billing_interval?: string
          _store_id: string
          _target_plan_code?: string
        }
        Returns: Json
      }
      backend_get_smart_delivery_job_context: {
        Args: { _job_id: string; _worker_id: string }
        Returns: Json
      }
      backend_get_store_smart_delivery_control_center: {
        Args: { _actor_user_id: string; _store_id: string }
        Returns: Json
      }
      backend_mark_evolution_whatsapp_state: {
        Args: {
          _display_phone_number?: string
          _instance_name: string
          _last_error?: string
          _state: string
          _store_id: string
        }
        Returns: Json
      }
      backend_mark_professional_service_checkout: {
        Args: {
          _checkout_session_id: string
          _checkout_url: string
          _order_id: string
        }
        Returns: Json
      }
      backend_process_resend_webhook_event: {
        Args: {
          _domain_name: string
          _domain_status: string
          _event_type: string
          _occurred_at: string
          _payload?: Json
          _provider_email_id: string
          _provider_event_id: string
          _reason: string
          _recipient_email: string
        }
        Returns: Json
      }
      backend_record_email_provider_runtime_health: {
        Args: {
          _api_key_configured: boolean
          _domain_verified: boolean
          _environment: string
          _last_error?: string
          _provider: string
          _sending_domain: string
          _webhook_secret_configured: boolean
          _webhook_secret_fingerprint: string
        }
        Returns: Json
      }
      backend_record_evolution_manual_send: {
        Args: {
          _actor_user_id: string
          _body: string
          _provider_message_id: string
          _recipient_e164: string
          _store_id: string
        }
        Returns: string
      }
      backend_record_maps_provider_runtime_health: {
        Args: {
          _api_key_configured: boolean
          _billing_confirmed: boolean
          _environment: string
          _error_code?: string
          _error_detail?: string
          _geocoding_api_enabled: boolean
          _kill_switch_enabled: boolean
          _provider: string
          _routes_api_enabled: boolean
        }
        Returns: Json
      }
      backend_record_push_provider_runtime_health: {
        Args: {
          _cloud_messaging_api_enabled: boolean
          _credentials_configured: boolean
          _environment: string
          _error_code?: string
          _error_detail?: string
          _project_id: string
          _provider: string
          _validate_only_verified: boolean
        }
        Returns: Json
      }
      backend_record_smart_delivery_provider_health: {
        Args: {
          _api_key_configured: boolean
          _error_code?: string
          _error_detail?: string
          _geocoding_api_enabled: boolean
          _kill_switch_enabled: boolean
          _routes_api_enabled: boolean
        }
        Returns: Json
      }
      backend_record_smart_delivery_usage: {
        Args: {
          _customer_charge_micros?: number
          _idempotency_key?: string
          _metadata?: Json
          _metric_code: string
          _provider_cost_micros?: number
          _quantity?: number
          _store_id: string
        }
        Returns: string
      }
      backend_record_stripe_order_dispute: {
        Args: {
          _amount_cents: number
          _currency: string
          _dispute_id: string
          _dispute_status: string
          _event_created?: number
          _event_id: string
          _metadata?: Json
          _payment_intent_id: string
          _stripe_account_id: string
        }
        Returns: Json
      }
      backend_record_stripe_order_refund: {
        Args: {
          _amount_refunded_cents: number
          _charge_id: string
          _currency: string
          _event_created?: number
          _event_id: string
          _metadata?: Json
          _payment_intent_id: string
          _stripe_account_id: string
        }
        Returns: Json
      }
      backend_record_stripe_payment_intent: {
        Args: {
          _amount_cents: number
          _application_fee_amount: number
          _currency: string
          _event_id?: string
          _last_error?: string
          _metadata?: Json
          _order_id: string
          _payment_intent_id: string
          _status: string
          _store_id: string
          _stripe_account_id: string
        }
        Returns: Json
      }
      backend_set_plan_cancel_state: {
        Args: { _cancel_at_period_end: boolean; _store_id: string }
        Returns: boolean
      }
      backend_set_store_smart_delivery_pause: {
        Args: {
          _actor_user_id: string
          _paused: boolean
          _reason?: string
          _store_id: string
        }
        Returns: Json
      }
      backend_stage_plan_change: {
        Args: {
          _effective_at: string
          _provider_schedule_id?: string
          _store_id: string
          _target_plan_id: string
          _target_plan_price_id: string
        }
        Returns: boolean
      }
      backend_transition_whatsapp_provisioning: {
        Args: {
          _checkout_reference?: string
          _last_error?: string
          _metadata?: Json
          _onboarding_url?: string
          _provider?: string
          _provider_reference?: string
          _request_id: string
          _status: string
        }
        Returns: Json
      }
      backend_upsert_evolution_whatsapp_account: {
        Args: {
          _display_phone_number?: string
          _instance_name: string
          _last_error?: string
          _status: string
          _store_id: string
        }
        Returns: Json
      }
      backend_upsert_route_estimate_cache: {
        Args: {
          _cache_key: string
          _destination_latitude: number
          _destination_longitude: number
          _distance_meters: number
          _duration_seconds: number
          _is_traffic_aware?: boolean
          _metadata?: Json
          _origin_latitude: number
          _origin_longitude: number
          _provider: string
          _provider_cost_micros?: number
          _store_id: string
          _traffic_duration_seconds?: number
          _travel_mode: string
          _ttl_seconds?: number
        }
        Returns: Json
      }
      backend_upsert_stripe_connect_account: {
        Args: {
          _business_type: string
          _charges_enabled: boolean
          _country: string
          _details_submitted: boolean
          _metadata?: Json
          _payouts_enabled: boolean
          _requirements_currently_due: Json
          _store_id: string
          _stripe_account_id: string
        }
        Returns: Json
      }
      backend_verify_push_worker_secret: {
        Args: { _candidate: string }
        Returns: boolean
      }
      backend_verify_smart_delivery_worker_secret: {
        Args: { _candidate: string }
        Returns: boolean
      }
      backend_verify_whatsapp_worker_secret: {
        Args: { _candidate: string }
        Returns: boolean
      }
      backend_whatsapp_worker_secret_ready: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      begin_store_meta_whatsapp_onboarding: {
        Args: { _store_id: string }
        Returns: Json
      }
      billing_begin_addon_checkout: {
        Args: {
          _actor_user_id: string
          _addon_code: string
          _billing_interval: string
          _idempotency_key: string
          _provider: string
          _store_id: string
        }
        Returns: Json
      }
      billing_begin_plan_checkout: {
        Args: {
          _actor_user_id: string
          _billing_interval: string
          _idempotency_key: string
          _plan_code: string
          _store_id: string
        }
        Returns: Json
      }
      billing_claim_addon_checkout_provider_create: {
        Args: { _actor_user_id: string; _attempt_id: string }
        Returns: Json
      }
      billing_complete_addon_checkout_provider_create: {
        Args: {
          _actor_user_id: string
          _attempt_id: string
          _checkout_url: string
          _provider: string
          _provider_status: string
          _provider_subscription_id: string
        }
        Returns: Json
      }
      billing_complete_plan_checkout_session_create: {
        Args: {
          _actor_user_id: string
          _attempt_id: string
          _checkout_url: string
          _provider_checkout_id: string
          _provider_status: string
        }
        Returns: Json
      }
      billing_get_addon_price_sync_context: {
        Args: {
          _actor_user_id: string
          _addon_price_id: string
          _provider: string
        }
        Returns: Json
      }
      billing_mark_addon_checkout_error: {
        Args: {
          _actor_user_id: string
          _attempt_id: string
          _definitive?: boolean
          _failure_code: string
          _last_error: string
        }
        Returns: boolean
      }
      billing_mark_plan_checkout_error: {
        Args: {
          _actor_user_id: string
          _attempt_id: string
          _definitive?: boolean
          _failure_code: string
          _last_error: string
        }
        Returns: boolean
      }
      billing_reconcile_stripe_plan_subscription: {
        Args: {
          _cancel_at_period_end: boolean
          _current_period_end: string
          _current_period_start: string
          _external_reference: string
          _provider_customer_id: string
          _provider_item_id: string
          _provider_price_id: string
          _provider_status: string
          _provider_subscription_id: string
          _trial_end: string
        }
        Returns: Json
      }
      billing_reconcile_stripe_plan_subscription_event: {
        Args: {
          _cancel_at_period_end: boolean
          _current_period_end: string
          _current_period_start: string
          _external_reference: string
          _provider_customer_id: string
          _provider_event_created: number
          _provider_item_id: string
          _provider_price_id: string
          _provider_status: string
          _provider_subscription_id: string
          _trial_end: string
        }
        Returns: Json
      }
      billing_record_provider_runtime_health: {
        Args: {
          _environment: string
          _last_error?: string
          _provider: string
          _token_configured: boolean
          _token_connected: boolean
          _token_upstream_status: number
          _webhook_secret_configured: boolean
          _webhook_secret_fingerprint: string
        }
        Returns: Json
      }
      billing_record_provider_webhook_delivery: {
        Args: {
          _environment: string
          _event_type: string
          _provider: string
          _provider_event_key: string
          _resource_id: string
          _webhook_secret_fingerprint: string
        }
        Returns: Json
      }
      billing_record_stripe_plan_invoice: {
        Args: {
          _amount_due_cents: number
          _amount_paid_cents: number
          _currency: string
          _due_at: string
          _metadata?: Json
          _paid_at: string
          _provider_event_key: string
          _provider_invoice_id: string
          _provider_payment_id: string
          _provider_status: string
          _provider_subscription_id: string
        }
        Returns: Json
      }
      billing_upsert_addon_provider_price_ref: {
        Args: {
          _actor_user_id: string
          _addon_price_id: string
          _metadata?: Json
          _provider: string
          _provider_plan_id: string
          _provider_status: string
        }
        Returns: Json
      }
      bulk_update_catalog_products: {
        Args: {
          _action: string
          _category_id?: string
          _product_ids: string[]
          _store_id: string
          _value?: boolean
        }
        Returns: Json
      }
      bulk_upsert_store_neighborhoods: {
        Args: { _items: Json; _store_id: string }
        Returns: Json
      }
      calculate_product_configuration_preview: {
        Args: {
          _product_id: string
          _quantity?: number
          _selections?: Json
          _store_id: string
          _variant_id?: string
        }
        Returns: Json
      }
      cancel_returned_delivery: {
        Args: {
          _customer_message?: string
          _expected_delivery_version: number
          _expected_order_version: number
          _internal_note?: string
          _order_id: string
          _reason_code: string
          _store_id: string
        }
        Returns: Json
      }
      cancel_store_order: {
        Args: {
          _customer_message?: string
          _expected_version: number
          _internal_note?: string
          _order_id: string
          _reason_code: string
          _store_id: string
        }
        Returns: Json
      }
      check_public_store_slug: { Args: { _slug: string }; Returns: Json }
      check_store_slug_availability: {
        Args: { _slug: string; _store_id: string }
        Returns: Json
      }
      claim_meta_whatsapp_onboarding_session: {
        Args: {
          _actor_user_id: string
          _business_id?: string
          _phone_number_id: string
          _session_id: string
          _store_id: string
          _waba_id: string
        }
        Returns: string
      }
      claim_meta_whatsapp_webhook_event: {
        Args: {
          _event_key: string
          _event_type: string
          _external_id?: string
          _payload_summary?: Json
        }
        Returns: string
      }
      claim_whatsapp_automation_jobs: {
        Args: { _limit?: number; _worker_id: string }
        Returns: {
          action_code: string
          attempt_count: number
          event_code: string
          id: string
          max_attempts: number
          payload: Json
          store_id: string
        }[]
      }
      clear_store_asset: {
        Args: { _slot: string; _store_id: string }
        Returns: Json
      }
      close_my_store_support_ticket: {
        Args: { _store_id: string; _ticket_id: string }
        Returns: Json
      }
      complete_meta_whatsapp_connection: {
        Args: {
          _access_token: string
          _actor_user_id: string
          _business_id: string
          _display_phone_number: string
          _graph_api_version: string
          _phone_number_id: string
          _quality_rating: string
          _session_id: string
          _store_id: string
          _template_count: number
          _token_expires_at?: string
          _verified_name: string
          _waba_id: string
          _webhook_subscribed: boolean
        }
        Returns: boolean
      }
      complete_my_delivery: {
        Args: {
          _delivery_id: string
          _expected_version: number
          _idempotency_key: string
          // Lote F2 — overload de 4 args no banco (com _proof_code);
          // a chamada tipada de 4 args passa pelo rpc `as any` do cliente.
          _proof_code?: string
        }
        Returns: Json
      }
      complete_my_delivery_return: {
        Args: {
          _delivery_id: string
          _expected_version: number
          _idempotency_key: string
        }
        Returns: Json
      }
      complete_my_delivery_with_proof_escape: {
        Args: {
          _delivery_id: string
          _expected_version: number
          _idempotency_key: string
          _reason_code: string
          _note?: string
        }
        Returns: Json
      }
      complete_my_initial_password_change: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      complete_store_pickup_order: {
        Args: {
          _expected_version: number
          _internal_note?: string
          _order_id: string
          _store_id: string
        }
        Returns: Json
      }
      complete_whatsapp_automation_job: {
        Args: {
          _job_id: string
          _message_id: string
          _provider_message_id: string
        }
        Returns: boolean
      }
      confirm_my_arrival_at_store: {
        Args: {
          _delivery_id: string
          _expected_version: number
          _idempotency_key: string
        }
        Returns: Json
      }
      confirm_my_order_pickup: {
        Args: {
          _delivery_id: string
          _expected_version: number
          _idempotency_key: string
        }
        Returns: Json
      }
      consume_edge_rate_limit: {
        Args: { _key: string; _limit: number; _window_seconds: number }
        Returns: boolean
      }
      courier_completed_deliveries_count: {
        Args: { _courier_id: string; _store_id: string }
        Returns: number
      }
      create_catalog_category: {
        Args: {
          _description?: string
          _is_active?: boolean
          _name: string
          _store_id: string
        }
        Returns: Json
      }
      create_catalog_promotion: {
        Args: {
          _category_id?: string
          _description: string
          _ends_at?: string
          _is_active?: boolean
          _kind: Database["public"]["Enums"]["promotion_type"]
          _max_discount_amount?: number
          _name: string
          _product_id?: string
          _starts_at?: string
          _store_id: string
          _value: number
        }
        Returns: Json
      }
      create_catalog_promotion_v2: {
        Args: {
          _acknowledge_negative_margin?: boolean
          _category_id?: string
          _description?: string
          _ends_at?: string
          _is_active?: boolean
          _kind?: string
          _max_discount_amount?: number
          _name: string
          _product_id?: string
          _starts_at?: string
          _store_id: string
          _value?: number
        }
        Returns: Json
      }
      create_option_group: {
        Args: {
          _description?: string
          _is_required?: boolean
          _max_selections?: number
          _min_selections?: number
          _name: string
          _portion_count?: number
          _price_effect?: string
          _pricing_strategy?: string
          _selection_type?: string
          _store_id: string
        }
        Returns: Json
      }
      create_option_item: {
        Args: {
          _additional_price?: number
          _description?: string
          _max_quantity?: number
          _name: string
          _option_group_id: string
          _store_id: string
        }
        Returns: Json
      }
      create_product_from_template: {
        Args: {
          _allows_notes?: boolean
          _base_price?: number
          _capabilities?: Json
          _category_id: string
          _description?: string
          _is_active?: boolean
          _is_featured?: boolean
          _is_sold_out?: boolean
          _measurement_unit?: string
          _minimum_quantity?: number
          _name: string
          _quantity_step?: number
          _sale_mode?: string
          _store_id: string
          _template_type?: string
          _variants?: Json
        }
        Returns: Json
      }
      create_product_variant: {
        Args: {
          _is_default?: boolean
          _name: string
          _package_quantity?: number
          _package_unit?: string
          _price: number
          _product_id: string
          _store_id: string
        }
        Returns: Json
      }
      create_simple_product: {
        Args: {
          _allows_notes?: boolean
          _base_price?: number
          _category_id: string
          _description?: string
          _is_active?: boolean
          _is_featured?: boolean
          _is_sold_out?: boolean
          _name: string
          _store_id: string
        }
        Returns: Json
      }
      deactivate_my_courier_push_token: {
        Args: { _store_id: string; _token: string }
        Returns: boolean
      }
      deactivate_store_courier: {
        Args: {
          _courier_id: string
          _expected_version: number
          _store_id: string
        }
        Returns: Json
      }
      decline_my_delivery_assignment: {
        Args: {
          _delivery_id: string
          _expected_version: number
          _idempotency_key: string
          _reason_code: string
        }
        Returns: Json
      }
      detach_option_group_from_product: {
        Args: {
          _option_group_id: string
          _product_id: string
          _store_id: string
        }
        Returns: Json
      }
      fail_courier_provisioning_admin: {
        Args: { _idempotency_key: string; _store_id: string }
        Returns: undefined
      }
      fail_meta_whatsapp_onboarding_session: {
        Args: {
          _actor_user_id: string
          _error_code: string
          _error_message: string
          _session_id: string
          _store_id: string
        }
        Returns: boolean
      }
      fail_store_provisioning: {
        Args: { _idempotency_key: string; _reason: string }
        Returns: undefined
      }
      fail_whatsapp_automation_job: {
        Args: {
          _error_code?: string
          _error_message?: string
          _job_id: string
          _message_id?: string
          _retryable?: boolean
        }
        Returns: string
      }
      finalize_meta_whatsapp_webhook_event: {
        Args: { _event_key: string; _last_error?: string; _status: string }
        Returns: boolean
      }
      get_catalog_menu_intelligence: {
        Args: { _days?: number; _store_id?: string }
        Returns: Json
      }
      get_catalog_product_category_placements: {
        Args: { _product_id: string; _store_id: string }
        Returns: Json
      }
      get_catalog_product_cost: {
        Args: { _id: string; _store_id: string }
        Returns: Json
      }
      get_courier_management_counts: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_meta_whatsapp_access_token: {
        Args: { _credential_ref: string; _store_id: string }
        Returns: string
      }
      get_meta_whatsapp_template_operation_context: {
        Args: {
          _actor_user_id: string
          _store_id: string
          _template_id?: string
        }
        Returns: Json
      }
      get_my_auth_context: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_authorization_context: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_catalog_overview: { Args: { _store_id?: string }; Returns: Json }
      get_my_catalog_product: {
        Args: { _id: string; _store_id: string }
        Returns: Json
      }
      get_my_courier_delivery_counter: {
        Args: { _end_date?: string; _start_date?: string }
        Returns: Json
      }
      get_my_courier_operational_context: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_courier_earnings: {
        Args: { _from: string; _to: string }
        Returns: Json
      }
      get_my_delivery_detail: { Args: { _delivery_id: string }; Returns: Json }
      get_my_delivery_proof_requirement: {
        Args: { _delivery_id: string }
        Returns: Json
      }
      get_my_store_addons: { Args: { _store_id: string }; Returns: Json }
      get_my_store_billing_access: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_my_store_business_report_summary: {
        Args: {
          _end_date?: string
          _period_type: string
          _start_date?: string
          _store_id: string
        }
        Returns: Json
      }
      get_my_store_configuration: {
        Args: { _store_id?: string }
        Returns: Json
      }
      get_my_store_courier_detail: {
        Args: { _courier_id: string; _store_id: string }
        Returns: Json
      }
      get_my_store_delivery_report_series:
        | {
            Args: {
              _end_date?: string
              _period_type: string
              _start_date?: string
            }
            Returns: Json
          }
        | {
            Args: {
              _end_date?: string
              _period_type: string
              _start_date?: string
              _store_id: string
            }
            Returns: Json
          }
      get_my_store_delivery_report_summary:
        | {
            Args: {
              _end_date?: string
              _period_type: string
              _start_date?: string
            }
            Returns: Json
          }
        | {
            Args: {
              _end_date?: string
              _period_type: string
              _start_date?: string
              _store_id: string
            }
            Returns: Json
          }
      get_my_store_email_readiness: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_my_store_entitlements: { Args: { _store_id: string }; Returns: Json }
      get_my_store_financial_center: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_my_store_operational_alerts: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_my_store_order_counts: { Args: { _store_id?: string }; Returns: Json }
      get_my_store_order_detail: {
        Args: { _order_id: string; _store_id: string }
        Returns: Json
      }
      get_my_store_order_history: {
        Args: { _order_id: string; _store_id: string }
        Returns: Json
      }
      get_my_store_payout_summary: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_my_store_plan_billing_detail: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_my_store_push_readiness: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_my_store_review_center: {
        Args: { _limit?: number; _offset?: number; _store_id: string }
        Returns: Json
      }
      get_my_store_delivery_proof_settings: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_my_store_dispatch_settings: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_my_store_smart_delivery_readiness: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_my_store_stripe_connect_status: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_my_store_support_center: {
        Args: { _limit?: number; _offset?: number; _store_id: string }
        Returns: Json
      }
      get_my_store_support_ticket: {
        Args: { _store_id: string; _ticket_id: string }
        Returns: Json
      }
      get_my_store_usage_summary: {
        Args: { _period_start?: string; _store_id: string }
        Returns: Json
      }
      get_option_group: {
        Args: { _id: string; _store_id: string }
        Returns: Json
      }
      get_platform_billing_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_platform_health_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_platform_recent_errors: { Args: { _limit?: number }; Returns: Json }
      get_product_advanced_builder: {
        Args: { _product_id: string; _store_id: string }
        Returns: Json
      }
      get_public_order_review_state: {
        Args: { _tracking_token: string }
        Returns: Json
      }
      get_store_addon_purchase_preflight: {
        Args: {
          _addon_code: string
          _billing_interval?: string
          _store_id: string
        }
        Returns: Json
      }
      get_store_automation_builder_catalog: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_store_billing_access: { Args: { _store_id: string }; Returns: Json }
      get_store_category_profile: { Args: { _store_id: string }; Returns: Json }
      get_store_crm_segment_summary: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_store_courier_earnings: {
        Args: {
          _courier_id: string
          _from: string
          _store_id: string
          _to: string
        }
        Returns: Json
      }
      get_store_delivery_assignment: {
        Args: { _order_id: string; _store_id: string }
        Returns: Json
      }
      get_store_delivery_pricing_config: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_store_evolution_whatsapp_connection: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_store_growth_summary: { Args: { _store_id: string }; Returns: Json }
      get_store_meta_whatsapp_connection: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_store_operational_preview: {
        Args: { _store_id?: string }
        Returns: Json
      }
      get_store_revenue_series: {
        Args: { _days?: number; _store_id: string }
        Returns: {
          avg_ticket: number
          day: string
          orders: number
          revenue: number
        }[]
      }
      get_store_whatsapp_consent_summary: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_store_whatsapp_readiness: {
        Args: { _store_id: string }
        Returns: Json
      }
      get_whatsapp_addon_provisioning: {
        Args: { _store_id: string }
        Returns: Json
      }
      heartbeat_my_courier_presence: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      list_active_category_profiles: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      list_catalog_product_category_placements: {
        Args: { _store_id: string }
        Returns: Json
      }
      list_delivery_neighborhood_distance_candidates: {
        Args: { _store_id: string }
        Returns: Json
      }
      list_eligible_couriers_for_delivery: {
        Args: { _order_id: string; _store_id: string }
        Returns: Json
      }
      list_my_catalog_categories: {
        Args: { _include_archived?: boolean; _store_id?: string }
        Returns: Json
      }
      list_my_catalog_products: {
        Args: {
          _category_id?: string
          _limit?: number
          _offset?: number
          _search?: string
          _status?: string
          _store_id?: string
        }
        Returns: Json
      }
      list_my_catalog_promotions: {
        Args: { _include_archived?: boolean; _store_id?: string }
        Returns: Json
      }
      list_my_completed_deliveries: {
        Args: { _limit?: number; _offset?: number }
        Returns: Json
      }
      list_my_kitchen_orders: { Args: { _store_id?: string }; Returns: Json }
      list_my_store_completed_deliveries:
        | {
            Args: {
              _courier_id?: string
              _end_date?: string
              _limit?: number
              _offset?: number
              _period_type: string
              _start_date?: string
            }
            Returns: Json
          }
        | {
            Args: {
              _courier_id?: string
              _end_date?: string
              _limit?: number
              _offset?: number
              _period_type: string
              _start_date?: string
              _store_id: string
            }
            Returns: Json
          }
      list_my_store_couriers: {
        Args: {
          _account?: string
          _availability?: string
          _presence?: string
          _store_id: string
        }
        Returns: Json
      }
      list_my_store_delivery_report_by_courier:
        | {
            Args: {
              _end_date?: string
              _period_type: string
              _start_date?: string
            }
            Returns: Json
          }
        | {
            Args: {
              _end_date?: string
              _period_type: string
              _start_date?: string
              _store_id: string
            }
            Returns: Json
          }
      list_my_store_orders: {
        Args: {
          _cursor?: string
          _cursor_id?: string
          _delayed_only?: boolean
          _from?: string
          _fulfillment?: string
          _limit?: number
          _search?: string
          _statuses?: string[]
          _store_id?: string
          _to?: string
        }
        Returns: Json
      }
      list_my_store_returned_deliveries: {
        Args: { _store_id: string }
        Returns: Json
      }
      list_my_stores: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name: string
          slug: string
        }[]
      }
      list_option_groups: {
        Args: { _include_archived?: boolean; _store_id?: string }
        Returns: Json
      }
      list_platform_stores: {
        Args: {
          _limit?: number
          _offset?: number
          _search?: string
          _status?: string
        }
        Returns: Json
      }
      list_product_variants: {
        Args: { _product_id: string; _store_id: string }
        Returns: Json
      }
      list_professional_services: {
        Args: { _store_id?: string }
        Returns: Json
      }
      list_store_automation_rules: {
        Args: { _store_id: string }
        Returns: {
          action_code: string
          config: Json
          created_at: string
          event_code: string
          id: string
          is_enabled: boolean
          name: string
          updated_at: string
        }[]
      }
      list_store_customer_insights: {
        Args: {
          _limit?: number
          _offset?: number
          _search?: string
          _segment?: string
          _store_id: string
        }
        Returns: Json
      }
      list_store_delivery_occurrences: {
        Args: { _order_id: string; _store_id: string }
        Returns: Json
      }
      list_store_marketing_campaigns: {
        Args: { _store_id: string }
        Returns: {
          audience: string
          channel: string
          created_at: string
          id: string
          message: string
          name: string
          status: string
          updated_at: string
        }[]
      }
      list_store_message_templates: {
        Args: { _store_id: string }
        Returns: {
          body: string
          channel: string
          code: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          provider_category: string
          provider_language: string
          provider_rejection_reason: string
          provider_status: string
          provider_status_updated_at: string
          provider_submission_error: string
          provider_submitted_at: string
          provider_synced_at: string
          provider_template_id: string
          provider_template_name: string
          purpose: string
          updated_at: string
        }[]
      }
      list_store_professional_service_orders: {
        Args: { _store_id: string }
        Returns: Json
      }
      list_store_whatsapp_consents: {
        Args: { _limit?: number; _store_id: string }
        Returns: {
          captured_at: string
          customer_id: string
          customer_name: string
          opted_in: boolean
          phone: string
          revoked_at: string
          source: string
          updated_at: string
        }[]
      }
      list_store_whatsapp_message_history: {
        Args: { _limit?: number; _store_id: string }
        Returns: {
          customer_id: string
          customer_name: string
          delivered_at: string
          error_code: string
          error_message: string
          failed_at: string
          id: string
          provider: string
          purpose: string
          queued_at: string
          read_at: string
          recipient_e164: string
          sent_at: string
          status: string
        }[]
      }
      list_store_whatsapp_message_history_v2: {
        Args: { _limit?: number; _store_id: string }
        Returns: {
          body_preview: string
          customer_id: string
          customer_name: string
          delivered_at: string
          error_code: string
          error_message: string
          event_code: string
          failed_at: string
          id: string
          latency_seconds: number
          provider: string
          purpose: string
          queued_at: string
          read_at: string
          recipient_e164: string
          sent_at: string
          status: string
        }[]
      }
      mark_store_order_ready: {
        Args: {
          _expected_version: number
          _internal_note?: string
          _order_id: string
          _store_id: string
        }
        Returns: Json
      }
      move_product_to_category: {
        Args: {
          _category_id: string
          _expected_updated_at?: string
          _id: string
          _store_id: string
        }
        Returns: Json
      }
      normalize_label: { Args: { _value: string }; Returns: string }
      normalize_store_slug: { Args: { _value: string }; Returns: string }
      open_my_store_support_ticket: {
        Args: {
          _category: string
          _message: string
          _store_id: string
          _subject: string
        }
        Returns: Json
      }
      prepare_evolution_manual_send: {
        Args: { _body: string; _phone: string; _store_id: string }
        Returns: Json
      }
      prepare_whatsapp_automation_job: {
        Args: { _job_id: string }
        Returns: Json
      }
      preview_store_delivery_estimate: {
        Args: {
          _destination_latitude: number
          _destination_longitude: number
          _store_id: string
          _travel_mode?: string
        }
        Returns: Json
      }
      provision_store_courier_admin: {
        Args: {
          _actor_user_id: string
          _auth_user_id: string
          _can_accept_deliveries: boolean
          _full_name: string
          _idempotency_key: string
          _is_active: boolean
          _login_identifier: string
          _phone: string
          _request_hash: string
          _store_id: string
          _synthetic_email: string
        }
        Returns: Json
      }
      provision_store_courier_admin_v2: {
        Args: {
          _actor_user_id: string
          _auth_user_id: string
          _can_accept_deliveries: boolean
          _full_name: string
          _idempotency_key: string
          _is_active: boolean
          _login_identifier: string
          _phone: string
          _request_hash: string
          _store_id: string
          _synthetic_email: string
          _vehicle: string
        }
        Returns: Json
      }
      provision_store_with_owner: {
        Args: {
          _city: string
          _idempotency_key: string
          _origin?: string
          _owner_full_name: string
          _owner_user_id: string
          _phone: string
          _plan_code?: string
          _request_hash: string
          _requested_by?: string
          _segment: string
          _slug: string
          _state: string
          _store_name: string
        }
        Returns: Json
      }
      reassign_delivery_courier: {
        Args: {
          _courier_id: string
          _expected_delivery_version: number
          _internal_note?: string
          _order_id: string
          _reason_code: string
          _store_id: string
        }
        Returns: Json
      }
      reconcile_store_billing: { Args: { _store_id: string }; Returns: Json }
      record_meta_whatsapp_template_submission: {
        Args: {
          _provider_category: string
          _provider_language: string
          _provider_status: string
          _provider_template_id: string
          _provider_template_name: string
          _store_id: string
          _template_id: string
        }
        Returns: boolean
      }
      record_meta_whatsapp_template_submission_failure: {
        Args: {
          _error_message: string
          _store_id: string
          _template_id: string
        }
        Returns: boolean
      }
      record_meta_whatsapp_template_sync: {
        Args: { _store_id: string; _template_count: number }
        Returns: boolean
      }
      register_my_courier_push_token: {
        Args: {
          _app_build?: string
          _app_version?: string
          _firebase_installation_id?: string
          _platform?: string
          _store_id: string
          _token: string
        }
        Returns: Json
      }
      reject_store_order: {
        Args: {
          _customer_message?: string
          _expected_version: number
          _internal_note?: string
          _order_id: string
          _reason_code: string
          _store_id: string
        }
        Returns: Json
      }
      reorder_catalog_categories: {
        Args: { _ids: string[]; _store_id: string }
        Returns: Json
      }
      reorder_catalog_products: {
        Args: { _category_id: string; _ids: string[]; _store_id: string }
        Returns: Json
      }
      reorder_option_items: {
        Args: { _ids: string[]; _option_group_id: string; _store_id: string }
        Returns: Json
      }
      reorder_product_option_groups: {
        Args: { _ids: string[]; _product_id: string; _store_id: string }
        Returns: Json
      }
      reorder_product_variants: {
        Args: { _ids: string[]; _product_id: string; _store_id: string }
        Returns: Json
      }
      reorder_store_neighborhoods: {
        Args: { _ids: string[]; _store_id: string }
        Returns: Json
      }
      reorder_store_payment_methods: {
        Args: { _ids: string[]; _store_id: string }
        Returns: Json
      }
      replace_store_delivery_radius_bands: {
        Args: { _bands: Json; _store_id: string }
        Returns: Json
      }
      replace_store_hours: {
        Args: { _expected_updated_at?: string; _hours: Json; _store_id: string }
        Returns: Json
      }
      replace_variant_option_prices: {
        Args: { _prices: Json; _product_id: string; _store_id: string }
        Returns: Json
      }
      reply_my_store_support_ticket: {
        Args: { _message: string; _store_id: string; _ticket_id: string }
        Returns: Json
      }
      reply_to_store_review: {
        Args: { _reply: string; _review_id: string; _store_id: string }
        Returns: Json
      }
      report_my_delivery_occurrence: {
        Args: {
          _code: string
          _delivery_id: string
          _expected_version: number
          _idempotency_key: string
          _note: string
        }
        Returns: Json
      }
      request_my_store_payout: {
        Args: {
          _idempotency_key: string
          _payout_speed: string
          _store_id: string
        }
        Returns: Json
      }
      request_professional_service: {
        Args: { _notes?: string; _service_code: string; _store_id: string }
        Returns: Json
      }
      request_whatsapp_addon: { Args: { _store_id: string }; Returns: Json }
      resolve_courier_create_store_admin: {
        Args: { _actor_user_id: string; _store_id: string }
        Returns: string
      }
      resolve_store_delivery_occurrence: {
        Args: {
          _expected_version: number
          _occurrence_id: string
          _resolution_note?: string
          _store_id: string
        }
        Returns: Json
      }
      retry_returned_delivery: {
        Args: {
          _address?: Json
          _expected_delivery_version: number
          _expected_order_version: number
          _internal_note?: string
          _order_id: string
          _store_id: string
        }
        Returns: Json
      }
      save_store_automation_rule: {
        Args: {
          _config?: Json
          _enabled: boolean
          _event_code: string
          _id: string
          _name: string
          _store_id: string
        }
        Returns: string
      }
      save_store_marketing_campaign: {
        Args: {
          _audience: string
          _id: string
          _message: string
          _name: string
          _status?: string
          _store_id: string
        }
        Returns: string
      }
      save_store_message_template: {
        Args: {
          _body: string
          _code: string
          _id: string
          _is_active?: boolean
          _name: string
          _provider_language?: string
          _provider_status?: string
          _provider_template_name?: string
          _purpose: string
          _store_id: string
        }
        Returns: string
      }
      search_catalog_product_search_aliases: {
        Args: {
          _limit?: number
          _offset?: number
          _search?: string
          _store_id: string
        }
        Returns: Json
      }
      set_catalog_category_active: {
        Args: {
          _expected_updated_at?: string
          _id: string
          _is_active: boolean
          _store_id: string
        }
        Returns: Json
      }
      set_catalog_category_image: {
        Args: { _id: string; _image_path: string; _store_id: string }
        Returns: Json
      }
      set_catalog_product_category_placements: {
        Args: {
          _category_ids: string[]
          _product_id: string
          _store_id: string
        }
        Returns: Json
      }
      set_catalog_promotion_active: {
        Args: {
          _expected_updated_at?: string
          _id: string
          _is_active: boolean
          _store_id: string
        }
        Returns: Json
      }
      set_catalog_promotion_active_v2: {
        Args: {
          _acknowledge_negative_margin?: boolean
          _expected_updated_at?: string
          _id: string
          _is_active: boolean
          _store_id: string
        }
        Returns: Json
      }
      set_customer_whatsapp_marketing_consent: {
        Args: {
          _customer_id: string
          _opted_in: boolean
          _source?: string
          _store_id: string
        }
        Returns: boolean
      }
      set_default_product_variant: {
        Args: { _expected_updated_at?: string; _id: string; _store_id: string }
        Returns: Json
      }
      set_my_courier_offline: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      set_my_courier_online: { Args: Record<PropertyKey, never>; Returns: Json }
      set_my_store_delivery_proof_mode: {
        Args: { _mode: string; _store_id: string }
        Returns: Json
      }
      set_my_store_dispatch_mode: {
        Args: { _mode: string; _store_id: string }
        Returns: Json
      }
      set_my_store_manual_open: {
        Args: {
          _expected_updated_at?: string
          _open: boolean
          _store_id: string
        }
        Returns: Json
      }
      set_my_store_manual_pix: {
        Args: {
          _enabled: boolean
          _pix_key?: string
          _pix_key_type?: string
          _store_id: string
        }
        Returns: Json
      }
      set_my_store_online_payments: {
        Args: {
          _acknowledge_fees?: boolean
          _enabled: boolean
          _store_id: string
        }
        Returns: Json
      }
      set_option_group_active: {
        Args: {
          _expected_updated_at?: string
          _id: string
          _is_active: boolean
          _store_id: string
        }
        Returns: Json
      }
      set_option_item_active: {
        Args: {
          _expected_updated_at?: string
          _id: string
          _is_active: boolean
          _store_id: string
        }
        Returns: Json
      }
      set_product_active: {
        Args: {
          _expected_updated_at?: string
          _id: string
          _is_active: boolean
          _store_id: string
        }
        Returns: Json
      }
      set_product_featured: {
        Args: {
          _expected_updated_at?: string
          _id: string
          _is_featured: boolean
          _store_id: string
        }
        Returns: Json
      }
      set_product_image: {
        Args: { _id: string; _image_path: string; _store_id: string }
        Returns: Json
      }
      set_product_sold_out: {
        Args: {
          _expected_updated_at?: string
          _id: string
          _is_sold_out: boolean
          _store_id: string
        }
        Returns: Json
      }
      set_product_variant_active: {
        Args: {
          _expected_updated_at?: string
          _id: string
          _is_active: boolean
          _store_id: string
        }
        Returns: Json
      }
      simulate_catalog_promotion: {
        Args: {
          _category_id?: string
          _kind: Database["public"]["Enums"]["promotion_type"]
          _max_discount_amount?: number
          _product_id?: string
          _store_id: string
          _value: number
        }
        Returns: Json
      }
      start_my_delivery: {
        Args: {
          _delivery_id: string
          _expected_version: number
          _idempotency_key: string
        }
        Returns: Json
      }
      start_my_delivery_return: {
        Args: {
          _delivery_id: string
          _expected_version: number
          _idempotency_key: string
          _note: string
          _reason_code: string
        }
        Returns: Json
      }
      start_store_order_preparation: {
        Args: {
          _expected_version: number
          _internal_note?: string
          _order_id: string
          _store_id: string
        }
        Returns: Json
      }
      storefront_active_promotions: { Args: { _slug: string }; Returns: Json }
      storefront_catalog: { Args: { _slug: string }; Returns: Json }
      storefront_catalog_enrichment: { Args: { _slug: string }; Returns: Json }
      storefront_delivery_quote: {
        Args: {
          _latitude?: number
          _longitude?: number
          _neighborhood_id?: string
          _slug: string
        }
        Returns: Json
      }
      storefront_fulfillment: { Args: { _slug: string }; Returns: Json }
      storefront_normalize_slug: { Args: { _slug: string }; Returns: string }
      set_store_courier_payment_terms: {
        Args: {
          _amount_cents: number
          _courier_id: string
          _expected_version: number
          _model: string
          _store_id: string
        }
        Returns: Json
      }
      storefront_delivery_proof: {
        Args: { _tracking_token: string }
        Returns: Json
      }
      storefront_order_tracking: {
        Args: { _known_version?: string; _token_hash: string }
        Returns: Json
      }
      storefront_payment_methods: {
        Args: { _fulfillment_type?: string; _slug: string }
        Returns: Json
      }
      storefront_price: {
        Args: {
          _product_id: string
          _quantity?: number
          _selections?: Json
          _slug: string
          _variant_id?: string
        }
        Returns: Json
      }
      storefront_price_with_promotions: {
        Args: {
          _product_id: string
          _quantity?: number
          _selections?: Json
          _slug: string
          _variant_id?: string
        }
        Returns: Json
      }
      storefront_product: {
        Args: { _product_id: string; _slug: string }
        Returns: Json
      }
      storefront_product_recommendations: {
        Args: { _product_ids: string[]; _slug: string }
        Returns: Json
      }
      storefront_review_summary: { Args: { _slug: string }; Returns: Json }
      storefront_store: { Args: { _slug: string }; Returns: Json }
      storefront_submit_order: {
        Args: { _payload: Json; _slug: string }
        Returns: Json
      }
      storefront_submit_order_v2: {
        Args: { _payload: Json; _slug: string }
        Returns: Json
      }
      storefront_validate_fulfillment: {
        Args: {
          _configuration_version?: string
          _delivery_area_id?: string
          _fulfillment_type: string
          _slug: string
        }
        Returns: Json
      }
      submit_store_order_review: {
        Args: {
          _comment?: string
          _delivery_rating?: number
          _food_rating?: number
          _overall_rating: number
          _tracking_token: string
        }
        Returns: Json
      }
      update_catalog_category: {
        Args: {
          _description: string
          _expected_updated_at?: string
          _id: string
          _is_active: boolean
          _name: string
          _store_id: string
        }
        Returns: Json
      }
      update_catalog_product_availability: {
        Args: {
          _available_from?: string
          _available_to?: string
          _available_weekdays?: number[]
          _expected_updated_at?: string
          _id: string
          _low_stock_threshold?: number
          _max_quantity?: number
          _stock_quantity?: number
          _store_id: string
        }
        Returns: Json
      }
      update_catalog_product_cost: {
        Args: {
          _expected_updated_at?: string
          _id: string
          _store_id: string
          _unit_cost?: number
        }
        Returns: Json
      }
      update_catalog_product_search_aliases: {
        Args: { _aliases: string[]; _product_id: string; _store_id: string }
        Returns: Json
      }
      update_option_group: {
        Args: {
          _description?: string
          _expected_updated_at?: string
          _id: string
          _is_required?: boolean
          _max_selections?: number
          _min_selections?: number
          _name: string
          _portion_count?: number
          _price_effect?: string
          _pricing_strategy?: string
          _selection_type?: string
          _store_id: string
        }
        Returns: Json
      }
      update_option_item: {
        Args: {
          _additional_price?: number
          _description?: string
          _expected_updated_at?: string
          _id: string
          _max_quantity?: number
          _name: string
          _store_id: string
        }
        Returns: Json
      }
      update_product_engine_profile: {
        Args: {
          _capabilities: Json
          _pricing_rules?: Json
          _product_id: string
          _product_type: string
          _store_id: string
        }
        Returns: Json
      }
      update_product_sale_mode: {
        Args: {
          _expected_updated_at?: string
          _measurement_unit?: string
          _minimum_quantity?: number
          _product_id: string
          _quantity_step?: number
          _sale_mode: string
          _store_id: string
        }
        Returns: Json
      }
      update_product_variant: {
        Args: {
          _expected_updated_at?: string
          _id: string
          _name: string
          _package_quantity?: number
          _package_unit?: string
          _price: number
          _store_id: string
        }
        Returns: Json
      }
      update_simple_product: {
        Args: {
          _allows_notes: boolean
          _base_price: number
          _category_id: string
          _description: string
          _expected_updated_at?: string
          _id: string
          _name: string
          _store_id: string
        }
        Returns: Json
      }
      update_store_address: {
        Args: {
          _address_complement: string
          _address_number: string
          _city: string
          _expected_updated_at?: string
          _neighborhood: string
          _postal_code: string
          _state: string
          _store_id: string
          _street: string
        }
        Returns: Json
      }
      update_store_courier: {
        Args: {
          _can_accept_deliveries: boolean
          _courier_id: string
          _expected_version: number
          _full_name: string
          _phone: string
          _store_id: string
        }
        Returns: Json
      }
      update_store_courier_profile: {
        Args: {
          _can_accept_deliveries: boolean
          _courier_id: string
          _expected_version: number
          _full_name: string
          _phone: string
          _store_id: string
          _vehicle: string
        }
        Returns: Json
      }
      update_store_delivery_pricing_config: {
        Args: {
          _fixed_eta_minutes?: number
          _fixed_fee?: number
          _fixed_min_order_amount?: number
          _mode: string
          _store_id: string
        }
        Returns: Json
      }
      update_store_location_coordinates: {
        Args: {
          _accuracy_meters?: number
          _expected_updated_at?: string
          _latitude: number
          _longitude: number
          _source?: string
          _store_id: string
        }
        Returns: Json
      }
      update_store_payment_method: {
        Args: {
          _available_for_delivery: boolean
          _available_for_pickup: boolean
          _id: string
          _instructions: string
          _is_active: boolean
          _label: string
          _needs_change: boolean
          _store_id: string
        }
        Returns: Json
      }
      update_store_profile: {
        Args: {
          _closed_message: string
          _description: string
          _document: string
          _email: string
          _expected_updated_at?: string
          _legal_name: string
          _name: string
          _phone: string
          _store_id: string
          _timezone: string
          _welcome_message: string
          _whatsapp: string
        }
        Returns: Json
      }
      update_store_service_settings: {
        Args: {
          _accepts_delivery: boolean
          _accepts_pickup: boolean
          _auto_open_by_hours: boolean
          _default_prep_minutes: number
          _expected_updated_at?: string
          _min_order_amount: number
          _sound_alert_enabled: boolean
          _store_id: string
        }
        Returns: Json
      }
      update_store_slug: {
        Args: {
          _expected_updated_at?: string
          _slug: string
          _store_id: string
        }
        Returns: Json
      }
      update_store_theme: {
        Args: {
          _brand_accent: string
          _brand_primary: string
          _cover_path?: string
          _expected_updated_at?: string
          _logo_path?: string
          _store_id: string
        }
        Returns: Json
      }
      upsert_store_neighborhood: {
        Args: {
          _delivery_fee: number
          _eta_minutes: number
          _id: string
          _is_active: boolean
          _min_order_amount: number
          _name: string
          _notes: string
          _store_id: string
        }
        Returns: Json
      }
      validate_product_configuration: {
        Args: { _product_id: string; _store_id: string }
        Returns: Json
      }
    }
    Enums: {
      app_permission:
        | "store.view_basic"
        | "store.update_profile"
        | "store.manage_settings"
        | "store.manage_hours"
        | "store.manage_neighborhoods"
        | "store.manage_payment_methods"
        | "catalog.view"
        | "catalog.create"
        | "catalog.update"
        | "catalog.archive"
        | "orders.view_queue"
        | "orders.view_customer_contact"
        | "orders.accept"
        | "orders.reject"
        | "orders.start_preparation"
        | "orders.mark_ready"
        | "orders.cancel"
        | "kitchen.view"
        | "kitchen.start_preparation"
        | "kitchen.mark_ready"
        | "team.view"
        | "team.invite"
        | "team.change_role"
        | "team.disable"
        | "couriers.view"
        | "couriers.create"
        | "couriers.update"
        | "couriers.assign"
        | "couriers.reset_access"
        | "courier.view_self"
        | "courier.view_offered_deliveries"
        | "courier.view_assigned_delivery"
        | "courier.update_delivery_status"
        | "courier.register_incident"
        | "reports.view_operational"
        | "subscription.view"
        | "platform.stores.view"
        | "platform.stores.create"
        | "platform.stores.update"
        | "platform.stores.suspend"
        | "platform.stores.reactivate"
        | "platform.plans.view"
        | "platform.plans.manage"
        | "platform.billing.view"
        | "platform.billing.register_payment"
        | "platform.audit.view"
        | "platform.support.open_context"
        | "orders.complete_pickup"
        | "orders.view_history"
      app_role:
        | "admin_plataforma"
        | "proprietario"
        | "gerente"
        | "atendente"
        | "cozinha"
        | "entregador"
      courier_status: "ativo" | "inativo"
      delivery_event_type:
        | "atribuida"
        | "aceita"
        | "chegada_loja"
        | "coleta"
        | "inicio_entrega"
        | "tentativa_falha"
        | "inicio_retorno"
        | "devolucao_loja"
        | "ocorrencia"
        | "concluida"
        | "cancelada"
      delivery_status:
        | "pendente"
        | "atribuida"
        | "aceita"
        | "coletada"
        | "em_rota"
        | "retornando_loja"
        | "devolvida_loja"
        | "concluida"
        | "cancelada"
      fulfillment_type: "entrega" | "retirada"
      measurement_unit: "unit" | "kg" | "g" | "l" | "ml"
      option_group_price_effect: "additive" | "replace_base"
      option_group_pricing_strategy: "sum" | "highest_price" | "average_price"
      option_selection_type: "unica" | "multipla" | "quantidade"
      order_status:
        | "aguardando_confirmacao"
        | "aceito"
        | "em_preparo"
        | "pronto"
        | "aguardando_entregador"
        | "saiu_para_entrega"
        | "entregue"
        | "aguardando_retirada"
        | "retirado"
        | "recusado"
        | "cancelado"
      payment_method_kind:
        | "dinheiro"
        | "cartao_credito"
        | "cartao_debito"
        | "pix"
        | "vale_refeicao"
        | "outro"
        | "stripe_online"
      pricing_unit: "unidade" | "quantidade" | "peso"
      product_sale_mode: "unit" | "measured" | "fixed_package"
      promotion_type: "percentual" | "valor_fixo"
      store_status: "em_implantacao" | "ativa" | "suspensa" | "inativa"
      subscription_payment_status:
        | "pago"
        | "pendente"
        | "cortesia"
        | "estornado"
      subscription_status:
        | "ativa"
        | "inadimplente"
        | "suspensa"
        | "cortesia"
        | "cancelada"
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
      app_permission: [
        "store.view_basic",
        "store.update_profile",
        "store.manage_settings",
        "store.manage_hours",
        "store.manage_neighborhoods",
        "store.manage_payment_methods",
        "catalog.view",
        "catalog.create",
        "catalog.update",
        "catalog.archive",
        "orders.view_queue",
        "orders.view_customer_contact",
        "orders.accept",
        "orders.reject",
        "orders.start_preparation",
        "orders.mark_ready",
        "orders.cancel",
        "kitchen.view",
        "kitchen.start_preparation",
        "kitchen.mark_ready",
        "team.view",
        "team.invite",
        "team.change_role",
        "team.disable",
        "couriers.view",
        "couriers.create",
        "couriers.update",
        "couriers.assign",
        "couriers.reset_access",
        "courier.view_self",
        "courier.view_offered_deliveries",
        "courier.view_assigned_delivery",
        "courier.update_delivery_status",
        "courier.register_incident",
        "reports.view_operational",
        "subscription.view",
        "platform.stores.view",
        "platform.stores.create",
        "platform.stores.update",
        "platform.stores.suspend",
        "platform.stores.reactivate",
        "platform.plans.view",
        "platform.plans.manage",
        "platform.billing.view",
        "platform.billing.register_payment",
        "platform.audit.view",
        "platform.support.open_context",
        "orders.complete_pickup",
        "orders.view_history",
      ],
      app_role: [
        "admin_plataforma",
        "proprietario",
        "gerente",
        "atendente",
        "cozinha",
        "entregador",
      ],
      courier_status: ["ativo", "inativo"],
      delivery_event_type: [
        "atribuida",
        "aceita",
        "chegada_loja",
        "coleta",
        "inicio_entrega",
        "tentativa_falha",
        "inicio_retorno",
        "devolucao_loja",
        "ocorrencia",
        "concluida",
        "cancelada",
      ],
      delivery_status: [
        "pendente",
        "atribuida",
        "aceita",
        "coletada",
        "em_rota",
        "retornando_loja",
        "devolvida_loja",
        "concluida",
        "cancelada",
      ],
      fulfillment_type: ["entrega", "retirada"],
      measurement_unit: ["unit", "kg", "g", "l", "ml"],
      option_group_price_effect: ["additive", "replace_base"],
      option_group_pricing_strategy: ["sum", "highest_price", "average_price"],
      option_selection_type: ["unica", "multipla", "quantidade"],
      order_status: [
        "aguardando_confirmacao",
        "aceito",
        "em_preparo",
        "pronto",
        "aguardando_entregador",
        "saiu_para_entrega",
        "entregue",
        "aguardando_retirada",
        "retirado",
        "recusado",
        "cancelado",
      ],
      payment_method_kind: [
        "dinheiro",
        "cartao_credito",
        "cartao_debito",
        "pix",
        "vale_refeicao",
        "outro",
        "stripe_online",
      ],
      pricing_unit: ["unidade", "quantidade", "peso"],
      product_sale_mode: ["unit", "measured", "fixed_package"],
      promotion_type: ["percentual", "valor_fixo"],
      store_status: ["em_implantacao", "ativa", "suspensa", "inativa"],
      subscription_payment_status: [
        "pago",
        "pendente",
        "cortesia",
        "estornado",
      ],
      subscription_status: [
        "ativa",
        "inadimplente",
        "suspensa",
        "cortesia",
        "cancelada",
      ],
    },
  },
} as const
