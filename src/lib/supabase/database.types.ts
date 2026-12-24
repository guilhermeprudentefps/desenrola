// Gerado por: supabase gen types typescript --project-id <DESENROLA-TESTE> --schema public (Fase 04B).
// Não edite à mão: regenere após aplicar novas migrations.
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
      account_deletion_files: {
        Row: {
          attempts: number
          bucket: string
          deleted_at: string | null
          last_error: string | null
          path: string
          request_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          bucket: string
          deleted_at?: string | null
          last_error?: string | null
          path: string
          request_id: string
        }
        Update: {
          attempts?: number
          bucket?: string
          deleted_at?: string | null
          last_error?: string | null
          path?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_deletion_files_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "account_deletion_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      account_deletion_requests: {
        Row: {
          access_revoked_at: string | null
          attempts: number
          auth_banned_at: string | null
          auth_deleted_at: string | null
          completed_at: string | null
          db_anonymized_at: string | null
          id: string
          last_error: string | null
          next_attempt_at: string | null
          profile_id: string
          requested_at: string
          stage: Database["public"]["Enums"]["deletion_stage"]
          storage_cleaned_at: string | null
        }
        ComputedFields: never
        Insert: {
          access_revoked_at?: string | null
          attempts?: number
          auth_banned_at?: string | null
          auth_deleted_at?: string | null
          completed_at?: string | null
          db_anonymized_at?: string | null
          id?: string
          last_error?: string | null
          next_attempt_at?: string | null
          profile_id: string
          requested_at?: string
          stage: Database["public"]["Enums"]["deletion_stage"]
          storage_cleaned_at?: string | null
        }
        Update: {
          access_revoked_at?: string | null
          attempts?: number
          auth_banned_at?: string | null
          auth_deleted_at?: string | null
          completed_at?: string | null
          db_anonymized_at?: string | null
          id?: string
          last_error?: string | null
          next_attempt_at?: string | null
          profile_id?: string
          requested_at?: string
          stage?: Database["public"]["Enums"]["deletion_stage"]
          storage_cleaned_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "account_deletion_requests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: number
          metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: never
          metadata?: NonNullable<Json>
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: never
          metadata?: NonNullable<Json>
        }
        Relationships: []
      }
      contact_events: {
        Row: {
          actor_id: string | null
          actor_store_id: string | null
          channel: Database["public"]["Enums"]["contact_channel"]
          context: Database["public"]["Enums"]["contact_context"]
          created_at: string
          id: string
          opportunity_id: string | null
          target_courier_id: string | null
          target_kind: Database["public"]["Enums"]["contact_target"]
          target_store_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_store_id?: string | null
          channel: Database["public"]["Enums"]["contact_channel"]
          context: Database["public"]["Enums"]["contact_context"]
          created_at?: string
          id?: string
          opportunity_id?: string | null
          target_courier_id?: string | null
          target_kind: Database["public"]["Enums"]["contact_target"]
          target_store_id?: string | null
        }
        Update: {
          actor_id?: string | null
          actor_store_id?: string | null
          channel?: Database["public"]["Enums"]["contact_channel"]
          context?: Database["public"]["Enums"]["contact_context"]
          created_at?: string
          id?: string
          opportunity_id?: string | null
          target_courier_id?: string | null
          target_kind?: Database["public"]["Enums"]["contact_target"]
          target_store_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contact_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_events_actor_store_id_fkey"
            columns: ["actor_store_id"]
            isOneToOne: false
            referencedRelation: "public_stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_events_actor_store_id_fkey"
            columns: ["actor_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_events_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_events_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "public_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_events_target_courier_id_fkey"
            columns: ["target_courier_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_events_target_store_id_fkey"
            columns: ["target_store_id"]
            isOneToOne: false
            referencedRelation: "public_stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_events_target_store_id_fkey"
            columns: ["target_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_private: {
        Row: {
          birth_date: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          birth_date: string
          updated_at?: string
          user_id: string
        }
        Update: {
          birth_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "courier_private_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "courier_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      courier_profiles: {
        Row: {
          availability_changed_at: string
          city: string
          city_key: string | null
          created_at: string
          display_name: string
          is_available: boolean
          neighborhood: string
          neighborhood_key: string | null
          photo_path: string | null
          role: Database["public"]["Enums"]["user_role"]
          show_phone: boolean
          show_whatsapp: boolean
          skills: string[]
          state: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          availability_changed_at?: string
          city: string
          city_key?: never
          created_at?: string
          display_name: string
          is_available?: boolean
          neighborhood: string
          neighborhood_key?: never
          photo_path?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          show_phone?: boolean
          show_whatsapp?: boolean
          skills?: string[]
          state: string
          updated_at?: string
          user_id: string
        }
        Update: {
          availability_changed_at?: string
          city?: string
          city_key?: never
          created_at?: string
          display_name?: string
          is_available?: boolean
          neighborhood?: string
          neighborhood_key?: never
          photo_path?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          show_phone?: boolean
          show_whatsapp?: boolean
          skills?: string[]
          state?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "courier_profiles_user_id_role_fkey"
            columns: ["user_id", "role"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "role"]
          },
        ]
      }
      interests: {
        Row: {
          courier_id: string
          courier_role: Database["public"]["Enums"]["user_role"]
          created_at: string
          id: string
          removed_at: string | null
          source_opportunity_id: string | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          courier_id: string
          courier_role?: Database["public"]["Enums"]["user_role"]
          created_at?: string
          id?: string
          removed_at?: string | null
          source_opportunity_id?: string | null
          store_id: string
        }
        Update: {
          courier_id?: string
          courier_role?: Database["public"]["Enums"]["user_role"]
          created_at?: string
          id?: string
          removed_at?: string | null
          source_opportunity_id?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "interests_courier_id_courier_role_fkey"
            columns: ["courier_id", "courier_role"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "role"]
          },
          {
            foreignKeyName: "interests_source_opportunity_id_fkey"
            columns: ["source_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interests_source_opportunity_id_fkey"
            columns: ["source_opportunity_id"]
            isOneToOne: false
            referencedRelation: "public_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interests_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "public_stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interests_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_document_versions: {
        Row: {
          content_url: string | null
          created_at: string
          document: Database["public"]["Enums"]["legal_document"]
          effective_at: string
          is_current: boolean
          version: string
        }
        ComputedFields: never
        Insert: {
          content_url?: string | null
          created_at?: string
          document: Database["public"]["Enums"]["legal_document"]
          effective_at: string
          is_current?: boolean
          version: string
        }
        Update: {
          content_url?: string | null
          created_at?: string
          document?: Database["public"]["Enums"]["legal_document"]
          effective_at?: string
          is_current?: boolean
          version?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          delivered_at: string | null
          delivery_attempts: number
          delivery_status: Database["public"]["Enums"]["delivery_status"]
          id: string
          last_error: string | null
          opportunity_id: string | null
          read_at: string | null
          recipient_id: string
          store_id: string | null
          title: string
          type: Database["public"]["Enums"]["notification_type"]
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          delivered_at?: string | null
          delivery_attempts?: number
          delivery_status?: Database["public"]["Enums"]["delivery_status"]
          id?: string
          last_error?: string | null
          opportunity_id?: string | null
          read_at?: string | null
          recipient_id: string
          store_id?: string | null
          title: string
          type: Database["public"]["Enums"]["notification_type"]
        }
        Update: {
          body?: string
          created_at?: string
          delivered_at?: string | null
          delivery_attempts?: number
          delivery_status?: Database["public"]["Enums"]["delivery_status"]
          id?: string
          last_error?: string | null
          opportunity_id?: string | null
          read_at?: string | null
          recipient_id?: string
          store_id?: string | null
          title?: string
          type?: Database["public"]["Enums"]["notification_type"]
        }
        Relationships: [
          {
            foreignKeyName: "notifications_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "public_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "public_stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunities: {
        Row: {
          city: string
          city_key: string | null
          closed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          expires_at: string | null
          id: string
          modality: Database["public"]["Enums"]["opportunity_modality"]
          neighborhood: string
          neighborhood_key: string | null
          pay_daily: number | null
          pay_per_km: number | null
          published_at: string
          remuneration: string
          republished_from: string | null
          root_opportunity_id: string | null
          shift: string
          state: string
          status: Database["public"]["Enums"]["opportunity_status"]
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city: string
          city_key?: never
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          expires_at?: string | null
          id?: string
          modality: Database["public"]["Enums"]["opportunity_modality"]
          neighborhood: string
          neighborhood_key?: never
          pay_daily?: number | null
          pay_per_km?: number | null
          published_at?: string
          remuneration: string
          republished_from?: string | null
          root_opportunity_id?: string | null
          shift: string
          state: string
          status?: Database["public"]["Enums"]["opportunity_status"]
          store_id: string
          updated_at?: string
        }
        Update: {
          city?: string
          city_key?: never
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          expires_at?: string | null
          id?: string
          modality?: Database["public"]["Enums"]["opportunity_modality"]
          neighborhood?: string
          neighborhood_key?: never
          pay_daily?: number | null
          pay_per_km?: number | null
          published_at?: string
          remuneration?: string
          republished_from?: string | null
          root_opportunity_id?: string | null
          shift?: string
          state?: string
          status?: Database["public"]["Enums"]["opportunity_status"]
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_republished_from_fkey"
            columns: ["republished_from"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_republished_from_fkey"
            columns: ["republished_from"]
            isOneToOne: false
            referencedRelation: "public_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_root_opportunity_id_fkey"
            columns: ["root_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_root_opportunity_id_fkey"
            columns: ["root_opportunity_id"]
            isOneToOne: false
            referencedRelation: "public_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "public_stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_revisions: {
        Row: {
          changed_at: string
          changed_by: string | null
          changes: NonNullable<Json>
          id: number
          opportunity_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          changes: NonNullable<Json>
          id?: never
          opportunity_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          changes?: NonNullable<Json>
          id?: never
          opportunity_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_revisions_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_revisions_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_revisions_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "public_opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_conflicts: {
        Row: {
          current_event_id: number | null
          current_paid_at: string | null
          current_status: Database["public"]["Enums"]["payment_status"]
          detected_at: string
          event_id: number
          event_paid_at: string | null
          event_status: Database["public"]["Enums"]["payment_status"]
          id: number
          occurred_at: string
          payment_id: string
          resolution_notes: string | null
          resolution_status:
            | Database["public"]["Enums"]["payment_status"]
            | null
          resolved_at: string | null
          resolved_by: string | null
        }
        ComputedFields: never
        Insert: {
          current_event_id?: number | null
          current_paid_at?: string | null
          current_status: Database["public"]["Enums"]["payment_status"]
          detected_at?: string
          event_id: number
          event_paid_at?: string | null
          event_status: Database["public"]["Enums"]["payment_status"]
          id?: never
          occurred_at: string
          payment_id: string
          resolution_notes?: string | null
          resolution_status?:
            | Database["public"]["Enums"]["payment_status"]
            | null
          resolved_at?: string | null
          resolved_by?: string | null
        }
        Update: {
          current_event_id?: number | null
          current_paid_at?: string | null
          current_status?: Database["public"]["Enums"]["payment_status"]
          detected_at?: string
          event_id?: number
          event_paid_at?: string | null
          event_status?: Database["public"]["Enums"]["payment_status"]
          id?: never
          occurred_at?: string
          payment_id?: string
          resolution_notes?: string | null
          resolution_status?:
            | Database["public"]["Enums"]["payment_status"]
            | null
          resolved_at?: string | null
          resolved_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_conflicts_current_event_id_fkey"
            columns: ["current_event_id"]
            isOneToOne: false
            referencedRelation: "payment_provider_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_conflicts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "payment_provider_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_conflicts_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_conflicts_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_provider_events: {
        Row: {
          event_id: string
          event_type: string
          id: number
          occurred_at: string
          payload: NonNullable<Json>
          processed_at: string | null
          processing_error: string | null
          processing_result: string | null
          provider: string
          received_at: string
          signature_verified: boolean
        }
        ComputedFields: never
        Insert: {
          event_id: string
          event_type: string
          id?: never
          occurred_at: string
          payload: NonNullable<Json>
          processed_at?: string | null
          processing_error?: string | null
          processing_result?: string | null
          provider: string
          received_at?: string
          signature_verified: boolean
        }
        Update: {
          event_id?: string
          event_type?: string
          id?: never
          occurred_at?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          processing_error?: string | null
          processing_result?: string | null
          provider?: string
          received_at?: string
          signature_verified?: boolean
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          confirmed_event_id: number | null
          created_at: string
          currency: string
          due_at: string | null
          id: string
          last_event_id: number | null
          paid_at: string | null
          provider: string
          provider_payment_id: string
          provider_state_at: string | null
          status: Database["public"]["Enums"]["payment_status"]
          subscription_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          confirmed_event_id?: number | null
          created_at?: string
          currency?: string
          due_at?: string | null
          id?: string
          last_event_id?: number | null
          paid_at?: string | null
          provider: string
          provider_payment_id: string
          provider_state_at?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          subscription_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          confirmed_event_id?: number | null
          created_at?: string
          currency?: string
          due_at?: string | null
          id?: string
          last_event_id?: number | null
          paid_at?: string | null
          provider?: string
          provider_payment_id?: string
          provider_state_at?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          subscription_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_confirmed_event_id_fkey"
            columns: ["confirmed_event_id"]
            isOneToOne: false
            referencedRelation: "payment_provider_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_last_event_id_fkey"
            columns: ["last_event_id"]
            isOneToOne: false
            referencedRelation: "payment_provider_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          billing_interval_months: number
          code: Database["public"]["Enums"]["subscription_plan"]
          is_active: boolean
          name: string
          price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_interval_months: number
          code: Database["public"]["Enums"]["subscription_plan"]
          is_active?: boolean
          name: string
          price: number
          updated_at?: string
        }
        Update: {
          billing_interval_months?: number
          code?: Database["public"]["Enums"]["subscription_plan"]
          is_active?: boolean
          name?: string
          price?: number
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          anonymized_at: string | null
          auth_user_id: string | null
          created_at: string
          full_name: string
          id: string
          phone: string | null
          phone_verified_at: string | null
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["account_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anonymized_at?: string | null
          auth_user_id?: string | null
          created_at?: string
          full_name: string
          id?: string
          phone?: string | null
          phone_verified_at?: string | null
          role: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["account_status"]
          updated_at?: string
        }
        Update: {
          anonymized_at?: string | null
          auth_user_id?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          phone_verified_at?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["account_status"]
          updated_at?: string
        }
        Relationships: []
      }
      provider_action_requests: {
        Row: {
          action: Database["public"]["Enums"]["provider_action"]
          attempts: number
          completed_at: string | null
          id: number
          last_error: string | null
          reason: string
          requested_at: string
          status: Database["public"]["Enums"]["provider_action_status"]
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["provider_action"]
          attempts?: number
          completed_at?: string | null
          id?: never
          last_error?: string | null
          reason: string
          requested_at?: string
          status?: Database["public"]["Enums"]["provider_action_status"]
          subscription_id: string
        }
        Update: {
          action?: Database["public"]["Enums"]["provider_action"]
          attempts?: number
          completed_at?: string | null
          id?: never
          last_error?: string | null
          reason?: string
          requested_at?: string
          status?: Database["public"]["Enums"]["provider_action_status"]
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_action_requests_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_event_applications: {
        Row: {
          applied_at: string
          entity_key: string
          entity_type: string
          event_id: number
          result: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string
          entity_key: string
          entity_type: string
          event_id: number
          result: string
        }
        Update: {
          applied_at?: string
          entity_key?: string
          entity_type?: string
          event_id?: number
          result?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_event_applications_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "payment_provider_events"
            referencedColumns: ["id"]
          },
        ]
      }
      report_moderation: {
        Row: {
          decided_at: string
          decided_by: string | null
          notes: string | null
          report_id: string
        }
        ComputedFields: never
        Insert: {
          decided_at?: string
          decided_by?: string | null
          notes?: string | null
          report_id: string
        }
        Update: {
          decided_at?: string
          decided_by?: string | null
          notes?: string | null
          report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_moderation_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_moderation_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: true
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          id: string
          reason: string
          reporter_id: string | null
          resolved_at: string | null
          status: Database["public"]["Enums"]["report_status"]
          target_courier_id: string | null
          target_kind: Database["public"]["Enums"]["report_target"]
          target_opportunity_id: string | null
          target_store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason: string
          reporter_id?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          target_courier_id?: string | null
          target_kind: Database["public"]["Enums"]["report_target"]
          target_opportunity_id?: string | null
          target_store_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          reporter_id?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          target_courier_id?: string | null
          target_kind?: Database["public"]["Enums"]["report_target"]
          target_opportunity_id?: string | null
          target_store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_target_courier_id_fkey"
            columns: ["target_courier_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_target_opportunity_id_fkey"
            columns: ["target_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_target_opportunity_id_fkey"
            columns: ["target_opportunity_id"]
            isOneToOne: false
            referencedRelation: "public_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_target_store_id_fkey"
            columns: ["target_store_id"]
            isOneToOne: false
            referencedRelation: "public_stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_target_store_id_fkey"
            columns: ["target_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_billing_coverage: {
        Row: {
          covered_since: string
          store_id: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          covered_since?: string
          store_id: string
          subscription_id: string
        }
        Update: {
          covered_since?: string
          store_id?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_billing_coverage_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "public_stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_billing_coverage_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_billing_coverage_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      store_photos: {
        Row: {
          created_at: string
          id: string
          position: number
          storage_path: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          position?: number
          storage_path: string
          store_id: string
        }
        Update: {
          created_at?: string
          id?: string
          position?: number
          storage_path?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_photos_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "public_stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_photos_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_private: {
        Row: {
          cnpj: string | null
          complement: string | null
          phone: string | null
          postal_code: string | null
          store_id: string
          street: string | null
          street_number: string | null
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          cnpj?: string | null
          complement?: string | null
          phone?: string | null
          postal_code?: string | null
          store_id: string
          street?: string | null
          street_number?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          cnpj?: string | null
          complement?: string | null
          phone?: string | null
          postal_code?: string | null
          store_id?: string
          street?: string | null
          street_number?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_private_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "public_stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_private_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          anonymized_at: string | null
          city: string
          city_key: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          is_searching: boolean
          logo_path: string | null
          name: string
          neighborhood: string
          neighborhood_key: string | null
          owner_id: string
          owner_role: Database["public"]["Enums"]["user_role"]
          searching_changed_at: string
          show_phone: boolean
          show_whatsapp: boolean
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anonymized_at?: string | null
          city: string
          city_key?: never
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_searching?: boolean
          logo_path?: string | null
          name: string
          neighborhood: string
          neighborhood_key?: never
          owner_id: string
          owner_role?: Database["public"]["Enums"]["user_role"]
          searching_changed_at?: string
          show_phone?: boolean
          show_whatsapp?: boolean
          state: string
          updated_at?: string
        }
        Update: {
          anonymized_at?: string | null
          city?: string
          city_key?: never
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_searching?: boolean
          logo_path?: string | null
          name?: string
          neighborhood?: string
          neighborhood_key?: never
          owner_id?: string
          owner_role?: Database["public"]["Enums"]["user_role"]
          searching_changed_at?: string
          show_phone?: boolean
          show_whatsapp?: boolean
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stores_owner_id_owner_role_fkey"
            columns: ["owner_id", "owner_role"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "role"]
          },
        ]
      }
      subscription_conflicts: {
        Row: {
          conflicting_subscription_id: string | null
          detected_at: string
          event_id: number | null
          id: number
          kind: string
          resolved_at: string | null
          resolved_by: string | null
          store_id: string | null
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          conflicting_subscription_id?: string | null
          detected_at?: string
          event_id?: number | null
          id?: never
          kind: string
          resolved_at?: string | null
          resolved_by?: string | null
          store_id?: string | null
          subscription_id: string
        }
        Update: {
          conflicting_subscription_id?: string | null
          detected_at?: string
          event_id?: number | null
          id?: never
          kind?: string
          resolved_at?: string | null
          resolved_by?: string | null
          store_id?: string | null
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_conflicts_conflicting_subscription_id_fkey"
            columns: ["conflicting_subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_conflicts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "payment_provider_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_conflicts_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_conflicts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "public_stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_conflicts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_conflicts_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_status_history: {
        Row: {
          changed_at: string
          event_id: number | null
          from_status: Database["public"]["Enums"]["subscription_status"] | null
          id: number
          subscription_id: string
          to_status: Database["public"]["Enums"]["subscription_status"]
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          event_id?: number | null
          from_status?:
            | Database["public"]["Enums"]["subscription_status"]
            | null
          id?: never
          subscription_id: string
          to_status: Database["public"]["Enums"]["subscription_status"]
        }
        Update: {
          changed_at?: string
          event_id?: number | null
          from_status?:
            | Database["public"]["Enums"]["subscription_status"]
            | null
          id?: never
          subscription_id?: string
          to_status?: Database["public"]["Enums"]["subscription_status"]
        }
        Relationships: [
          {
            foreignKeyName: "subscription_status_history_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "payment_provider_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_status_history_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          canceled_at: string | null
          checkout_expires_at: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          idempotency_key: string
          last_event_id: number | null
          needs_review: boolean
          plan: Database["public"]["Enums"]["subscription_plan"]
          price: number
          provider: string
          provider_customer_id: string | null
          provider_state_at: string | null
          provider_subscription_id: string | null
          scope_key: string | null
          status: Database["public"]["Enums"]["subscription_status"]
          store_id: string | null
          subscriber_id: string
          subscriber_role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          checkout_expires_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          idempotency_key: string
          last_event_id?: number | null
          needs_review?: boolean
          plan: Database["public"]["Enums"]["subscription_plan"]
          price: number
          provider: string
          provider_customer_id?: string | null
          provider_state_at?: string | null
          provider_subscription_id?: string | null
          scope_key?: never
          status?: Database["public"]["Enums"]["subscription_status"]
          store_id?: string | null
          subscriber_id: string
          subscriber_role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          checkout_expires_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          idempotency_key?: string
          last_event_id?: number | null
          needs_review?: boolean
          plan?: Database["public"]["Enums"]["subscription_plan"]
          price?: number
          provider?: string
          provider_customer_id?: string | null
          provider_state_at?: string | null
          provider_subscription_id?: string | null
          scope_key?: never
          status?: Database["public"]["Enums"]["subscription_status"]
          store_id?: string | null
          subscriber_id?: string
          subscriber_role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_last_event_id_fkey"
            columns: ["last_event_id"]
            isOneToOne: false
            referencedRelation: "payment_provider_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_plan_fkey"
            columns: ["plan"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "subscriptions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "public_stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_subscriber_id_subscriber_role_fkey"
            columns: ["subscriber_id", "subscriber_role"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "role"]
          },
        ]
      }
      terms_acceptances: {
        Row: {
          accepted_at: string
          document: Database["public"]["Enums"]["legal_document"]
          id: string
          profile_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          document: Database["public"]["Enums"]["legal_document"]
          id?: string
          profile_id: string
          version: string
        }
        Update: {
          accepted_at?: string
          document?: Database["public"]["Enums"]["legal_document"]
          id?: string
          profile_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "terms_acceptances_document_version_fkey"
            columns: ["document", "version"]
            isOneToOne: false
            referencedRelation: "legal_document_versions"
            referencedColumns: ["document", "version"]
          },
          {
            foreignKeyName: "terms_acceptances_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      public_opportunities: {
        Row: {
          city: string | null
          closed_at: string | null
          description: string | null
          effective_status:
            | Database["public"]["Enums"]["opportunity_status"]
            | null
          expires_at: string | null
          id: string | null
          is_available: boolean | null
          modality: Database["public"]["Enums"]["opportunity_modality"] | null
          neighborhood: string | null
          pay_daily: number | null
          pay_per_km: number | null
          published_at: string | null
          remuneration: string | null
          republished_from: string | null
          root_opportunity_id: string | null
          shift: string | null
          state: string | null
          status: Database["public"]["Enums"]["opportunity_status"] | null
          store_id: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          closed_at?: string | null
          description?: string | null
          effective_status?: never
          expires_at?: string | null
          id?: string | null
          is_available?: never
          modality?: Database["public"]["Enums"]["opportunity_modality"] | null
          neighborhood?: string | null
          pay_daily?: number | null
          pay_per_km?: number | null
          published_at?: string | null
          remuneration?: string | null
          republished_from?: string | null
          root_opportunity_id?: string | null
          shift?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["opportunity_status"] | null
          store_id?: string | null
        }
        Update: {
          city?: string | null
          closed_at?: string | null
          description?: string | null
          effective_status?: never
          expires_at?: string | null
          id?: string | null
          is_available?: never
          modality?: Database["public"]["Enums"]["opportunity_modality"] | null
          neighborhood?: string | null
          pay_daily?: number | null
          pay_per_km?: number | null
          published_at?: string | null
          remuneration?: string | null
          republished_from?: string | null
          root_opportunity_id?: string | null
          shift?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["opportunity_status"] | null
          store_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "opportunities_republished_from_fkey"
            columns: ["republished_from"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_republished_from_fkey"
            columns: ["republished_from"]
            isOneToOne: false
            referencedRelation: "public_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_root_opportunity_id_fkey"
            columns: ["root_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_root_opportunity_id_fkey"
            columns: ["root_opportunity_id"]
            isOneToOne: false
            referencedRelation: "public_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "public_stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      public_stores: {
        Row: {
          city: string | null
          created_at: string | null
          description: string | null
          id: string | null
          is_searching: boolean | null
          logo_path: string | null
          name: string | null
          neighborhood: string | null
          show_phone: boolean | null
          show_whatsapp: boolean | null
          state: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string | null
          description?: string | null
          id?: string | null
          is_searching?: boolean | null
          logo_path?: string | null
          name?: string | null
          neighborhood?: string | null
          show_phone?: boolean | null
          show_whatsapp?: boolean | null
          state?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string | null
          description?: string | null
          id?: string | null
          is_searching?: boolean | null
          logo_path?: string | null
          name?: string | null
          neighborhood?: string | null
          show_phone?: boolean | null
          show_whatsapp?: boolean | null
          state?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_resolve_payment_conflict: {
        Args: {
          p_conflict_id: number
          p_notes: string
          p_status: Database["public"]["Enums"]["payment_status"]
        }
        Returns: undefined
      }
      admin_resolve_report: {
        Args: {
          p_notes?: string
          p_report_id: string
          p_status: Database["public"]["Enums"]["report_status"]
        }
        Returns: undefined
      }
      admin_set_account_status: {
        Args: {
          p_profile_id: string
          p_reason: string
          p_status: Database["public"]["Enums"]["account_status"]
        }
        Returns: undefined
      }
      admin_store_entitlements: {
        Args: { p_store_ids: string[] }
        Returns: {
          active_plan: Database["public"]["Enums"]["subscription_plan"] | null
          free_trial_ends_at: string | null
          has_paid_access: boolean
          store_id: string
        }[]
      }
      close_opportunity: {
        Args: { p_opportunity_id: string }
        Returns: undefined
      }
      get_courier_card: {
        Args: { p_user_id: string }
        Returns: {
          age: number
          availability_changed_at: string
          city: string
          display_name: string
          has_phone: boolean
          has_whatsapp: boolean
          is_available: boolean
          neighborhood: string
          photo_path: string
          skills: string[]
          state: string
          user_id: string
        }[]
      }
      get_my_deletion_request: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      my_store_access: {
        Args: Record<PropertyKey, never>
        Returns: {
          demo_until: string | null
          has_paid_access: boolean
          store_id: string
        }[]
      }
      my_store_entitlements: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_plan: Database["public"]["Enums"]["subscription_plan"] | null
          free_trial_ends_at: string | null
          has_paid_access: boolean
          store_id: string
        }[]
      }
      list_my_stores: {
        Args: Record<PropertyKey, never>
        Returns: {
          anonymized_at: string | null
          city: string
          city_key: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          is_searching: boolean
          logo_path: string | null
          name: string
          neighborhood: string
          neighborhood_key: string | null
          owner_id: string
          owner_role: Database["public"]["Enums"]["user_role"]
          searching_changed_at: string
          show_phone: boolean
          show_whatsapp: boolean
          state: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "stores"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      request_account_deletion: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      request_contact: {
        Args: {
          p_actor_store_id?: string
          p_channel: Database["public"]["Enums"]["contact_channel"]
          p_context: Database["public"]["Enums"]["contact_context"]
          p_opportunity_id?: string
          p_target_id: string
          p_target_kind: Database["public"]["Enums"]["contact_target"]
        }
        Returns: string
      }
      request_recovery: { Args: { p_subscription_id: string }; Returns: Json }
      search_couriers: {
        Args: {
          p_city: string
          p_limit?: number
          p_neighborhood?: string
          p_offset?: number
          p_only_available?: boolean
          p_state: string
        }
        Returns: {
          age: number
          availability_changed_at: string
          city: string
          display_name: string
          has_phone: boolean
          has_whatsapp: boolean
          is_available: boolean
          neighborhood: string
          photo_path: string
          skills: string[]
          state: string
          user_id: string
        }[]
      }
    }
    Enums: {
      account_status: "ativo" | "suspenso" | "exclusao_pendente" | "excluido"
      contact_channel: "whatsapp" | "telefone"
      contact_context: "perfil" | "oportunidade" | "fila_interesse" | "busca"
      contact_target: "motoboy" | "estabelecimento"
      deletion_stage:
        | "aguardando_cancelamento"
        | "pendente"
        | "dados_anonimizados"
        | "arquivos_removidos"
        | "concluida"
      delivery_status: "pendente" | "enviada" | "falhou" | "ignorada"
      legal_document: "termos_uso" | "politica_privacidade"
      notification_type:
        | "nova_oportunidade"
        | "assinatura"
        | "cobranca"
        | "sistema"
      opportunity_modality: "fixo" | "freelancer"
      opportunity_status: "aberta" | "expirada" | "encerrada"
      payment_status:
        | "pendente"
        | "confirmado"
        | "falhou"
        | "estornado"
        | "cancelado"
        | "em_revisao"
      provider_action: "cancelar_renovacao" | "cancelar_checkout"
      provider_action_status: "pendente" | "concluida" | "falhou"
      report_status: "aberta" | "em_analise" | "resolvida" | "descartada"
      report_target: "motoboy" | "estabelecimento" | "oportunidade"
      subscription_plan: "mensal" | "anual"
      subscription_status:
        | "pendente"
        | "ativa"
        | "inadimplente"
        | "cancelada"
        | "expirada"
      user_role: "motoboy" | "lojista" | "admin"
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
      account_status: ["ativo", "suspenso", "exclusao_pendente", "excluido"],
      contact_channel: ["whatsapp", "telefone"],
      contact_context: ["perfil", "oportunidade", "fila_interesse", "busca"],
      contact_target: ["motoboy", "estabelecimento"],
      deletion_stage: [
        "aguardando_cancelamento",
        "pendente",
        "dados_anonimizados",
        "arquivos_removidos",
        "concluida",
      ],
      delivery_status: ["pendente", "enviada", "falhou", "ignorada"],
      legal_document: ["termos_uso", "politica_privacidade"],
      notification_type: [
        "nova_oportunidade",
        "assinatura",
        "cobranca",
        "sistema",
      ],
      opportunity_modality: ["fixo", "freelancer"],
      opportunity_status: ["aberta", "expirada", "encerrada"],
      payment_status: [
        "pendente",
        "confirmado",
        "falhou",
        "estornado",
        "cancelado",
        "em_revisao",
      ],
      provider_action: ["cancelar_renovacao", "cancelar_checkout"],
      provider_action_status: ["pendente", "concluida", "falhou"],
      report_status: ["aberta", "em_analise", "resolvida", "descartada"],
      report_target: ["motoboy", "estabelecimento", "oportunidade"],
      subscription_plan: ["mensal", "anual"],
      subscription_status: [
        "pendente",
        "ativa",
        "inadimplente",
        "cancelada",
        "expirada",
      ],
      user_role: ["motoboy", "lojista", "admin"],
    },
  },
} as const
