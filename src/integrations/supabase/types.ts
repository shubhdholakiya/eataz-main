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
    PostgrestVersion: "13.0.4"
  }
  public: {
    Tables: {
      audit_events: {
        Row: {
          action: string
          actor_id: string | null
          actor_type: string
          created_at: string
          data: Json | null
          entity: string
          entity_id: string | null
          id: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_type: string
          created_at?: string
          data?: Json | null
          entity: string
          entity_id?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_type?: string
          created_at?: string
          data?: Json | null
          entity?: string
          entity_id?: string | null
          id?: string
        }
        Relationships: []
      }
      billing_accounts: {
        Row: {
          created_at: string
          current_period_end: string | null
          id: string
          plan: string | null
          status: string | null
          stripe_customer_id: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan?: string | null
          status?: string | null
          stripe_customer_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan?: string | null
          status?: string | null
          stripe_customer_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          id: string
          name: string
          restaurant_id: string
          sort_order: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          restaurant_id: string
          sort_order?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          restaurant_id?: string
          sort_order?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_sessions: {
        Row: {
          created_at: string
          demo_token: string
          id: string
          ip_address: string | null
          last_seen_at: string
          restaurant_id: string
          user_agent: string | null
        }
        Insert: {
          created_at?: string
          demo_token: string
          id?: string
          ip_address?: string | null
          last_seen_at?: string
          restaurant_id: string
          user_agent?: string | null
        }
        Update: {
          created_at?: string
          demo_token?: string
          id?: string
          ip_address?: string | null
          last_seen_at?: string
          restaurant_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "demo_sessions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_tenants: {
        Row: {
          active_restaurant_id: string | null
          created_at: string
          demo_key: string | null
          expires_at: string | null
          id: string
        }
        Insert: {
          active_restaurant_id?: string | null
          created_at?: string
          demo_key?: string | null
          expires_at?: string | null
          id?: string
        }
        Update: {
          active_restaurant_id?: string | null
          created_at?: string
          demo_key?: string | null
          expires_at?: string | null
          id?: string
        }
        Relationships: []
      }
      features: {
        Row: {
          created_at: string
          id: string
          key: string
          restaurant_id: string | null
          updated_at: string
          value: Json | null
        }
        Insert: {
          created_at?: string
          id?: string
          key: string
          restaurant_id?: string | null
          updated_at?: string
          value?: Json | null
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          restaurant_id?: string | null
          updated_at?: string
          value?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "features_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          category_id: string
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_available: boolean | null
          name: string
          prep_minutes: number | null
          price_cents: number
          restaurant_id: string
          updated_at: string
        }
        Insert: {
          category_id: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean | null
          name: string
          prep_minutes?: number | null
          price_cents: number
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean | null
          name?: string
          prep_minutes?: number | null
          price_cents?: number
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          address: string | null
          created_at: string
          id: string
          name: string
          restaurant_id: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          name: string
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          name?: string
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "locations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      modifier_groups: {
        Row: {
          created_at: string
          id: string
          is_required: boolean | null
          max_selections: number | null
          min_selections: number | null
          name: string
          restaurant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_required?: boolean | null
          max_selections?: number | null
          min_selections?: number | null
          name: string
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_required?: boolean | null
          max_selections?: number | null
          min_selections?: number | null
          name?: string
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "modifier_groups_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      modifiers: {
        Row: {
          created_at: string
          group_id: string
          id: string
          is_default: boolean | null
          name: string
          price_delta_cents: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          is_default?: boolean | null
          name: string
          price_delta_cents?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          is_default?: boolean | null
          name?: string
          price_delta_cents?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "modifiers_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "modifier_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      order_counters: {
        Row: {
          last_number: number | null
          restaurant_id: string
        }
        Insert: {
          last_number?: number | null
          restaurant_id: string
        }
        Update: {
          last_number?: number | null
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_counters_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_item_modifiers: {
        Row: {
          created_at: string
          modifier_id: string
          name_snapshot: string
          order_item_id: string
          price_delta_snapshot_cents: number
        }
        Insert: {
          created_at?: string
          modifier_id: string
          name_snapshot: string
          order_item_id: string
          price_delta_snapshot_cents?: number
        }
        Update: {
          created_at?: string
          modifier_id?: string
          name_snapshot?: string
          order_item_id?: string
          price_delta_snapshot_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_item_modifiers_modifier_id_fkey"
            columns: ["modifier_id"]
            isOneToOne: false
            referencedRelation: "modifiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_item_modifiers_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          item_id: string | null
          name_snapshot: string
          notes: string | null
          order_id: string
          price_snapshot_cents: number
          quantity: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          item_id?: string | null
          name_snapshot: string
          notes?: string | null
          order_id: string
          price_snapshot_cents: number
          quantity?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string | null
          name_snapshot?: string
          notes?: string | null
          order_id?: string
          price_snapshot_cents?: number
          quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          code: string
          created_at: string
          discount_reason: string | null
          guests: number | null
          id: string
          location_id: string | null
          notes: string | null
          placed_at: string
          public_token: string
          restaurant_id: string
          service_charge_cents: number
          source: Database["public"]["Enums"]["order_source"]
          status: Database["public"]["Enums"]["order_status"] | null
          subtotal_cents: number
          table_id: string | null
          tax_cents: number
          tip_cents: number
          total_cents: number
          updated_at: string
          waived_amount_cents: number | null
        }
        Insert: {
          code: string
          created_at?: string
          discount_reason?: string | null
          guests?: number | null
          id?: string
          location_id?: string | null
          notes?: string | null
          placed_at?: string
          public_token?: string
          restaurant_id: string
          service_charge_cents?: number
          source: Database["public"]["Enums"]["order_source"]
          status?: Database["public"]["Enums"]["order_status"] | null
          subtotal_cents?: number
          table_id?: string | null
          tax_cents?: number
          tip_cents?: number
          total_cents?: number
          updated_at?: string
          waived_amount_cents?: number | null
        }
        Update: {
          code?: string
          created_at?: string
          discount_reason?: string | null
          guests?: number | null
          id?: string
          location_id?: string | null
          notes?: string | null
          placed_at?: string
          public_token?: string
          restaurant_id?: string
          service_charge_cents?: number
          source?: Database["public"]["Enums"]["order_source"]
          status?: Database["public"]["Enums"]["order_status"] | null
          subtotal_cents?: number
          table_id?: string | null
          tax_cents?: number
          tip_cents?: number
          total_cents?: number
          updated_at?: string
          waived_amount_cents?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_providers: {
        Row: {
          config: Json | null
          created_at: string
          id: string
          is_active: boolean | null
          kind: Database["public"]["Enums"]["payment_provider_kind"]
          name: string
          restaurant_id: string | null
          updated_at: string
        }
        Insert: {
          config?: Json | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          kind: Database["public"]["Enums"]["payment_provider_kind"]
          name: string
          restaurant_id?: string | null
          updated_at?: string
        }
        Update: {
          config?: Json | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          kind?: Database["public"]["Enums"]["payment_provider_kind"]
          name?: string
          restaurant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_providers_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_cents: number
          created_at: string
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          order_id: string
          provider_kind:
            | Database["public"]["Enums"]["payment_provider_kind"]
            | null
          provider_ref: string | null
          provider_status:
            | Database["public"]["Enums"]["payment_provider_status"]
            | null
          receipt_url: string | null
          status: Database["public"]["Enums"]["payment_status"]
          stripe_payment_intent_id: string | null
          updated_at: string
        }
        Insert: {
          amount_cents: number
          created_at?: string
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          order_id: string
          provider_kind?:
            | Database["public"]["Enums"]["payment_provider_kind"]
            | null
          provider_ref?: string | null
          provider_status?:
            | Database["public"]["Enums"]["payment_provider_status"]
            | null
          receipt_url?: string | null
          status: Database["public"]["Enums"]["payment_status"]
          stripe_payment_intent_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          order_id?: string
          provider_kind?:
            | Database["public"]["Enums"]["payment_provider_kind"]
            | null
          provider_ref?: string | null
          provider_status?:
            | Database["public"]["Enums"]["payment_provider_status"]
            | null
          receipt_url?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          stripe_payment_intent_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_reservations: {
        Row: {
          created_at: string
          held_until: string | null
          id: string
          status: string | null
          subdomain: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          held_until?: string | null
          id?: string
          status?: string | null
          subdomain?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          held_until?: string | null
          id?: string
          status?: string | null
          subdomain?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      restaurants: {
        Row: {
          converted_at: string | null
          created_at: string
          currency: string | null
          demo_expires_at: string | null
          demo_origin_ip: string | null
          demo_token: string | null
          id: string
          is_active: boolean | null
          is_demo: boolean
          name: string
          service_charge_pct: number | null
          subdomain: string
          tax_rate_pct: number | null
          timezone: string | null
          updated_at: string
        }
        Insert: {
          converted_at?: string | null
          created_at?: string
          currency?: string | null
          demo_expires_at?: string | null
          demo_origin_ip?: string | null
          demo_token?: string | null
          id?: string
          is_active?: boolean | null
          is_demo?: boolean
          name: string
          service_charge_pct?: number | null
          subdomain: string
          tax_rate_pct?: number | null
          timezone?: string | null
          updated_at?: string
        }
        Update: {
          converted_at?: string | null
          created_at?: string
          currency?: string | null
          demo_expires_at?: string | null
          demo_origin_ip?: string | null
          demo_token?: string | null
          id?: string
          is_active?: boolean | null
          is_demo?: boolean
          name?: string
          service_charge_pct?: number | null
          subdomain?: string
          tax_rate_pct?: number | null
          timezone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      staff: {
        Row: {
          auth_user_id: string | null
          created_at: string
          email: string
          id: string
          is_active: boolean | null
          name: string
          restaurant_id: string
          role: Database["public"]["Enums"]["staff_role"]
          updated_at: string
        }
        Insert: {
          auth_user_id?: string | null
          created_at?: string
          email: string
          id?: string
          is_active?: boolean | null
          name: string
          restaurant_id: string
          role: Database["public"]["Enums"]["staff_role"]
          updated_at?: string
        }
        Update: {
          auth_user_id?: string | null
          created_at?: string
          email?: string
          id?: string
          is_active?: boolean | null
          name?: string
          restaurant_id?: string
          role?: Database["public"]["Enums"]["staff_role"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          billing_account_id: string | null
          cancel_at_period_end: boolean | null
          created_at: string
          id: string
          status: string | null
          stripe_subscription_id: string | null
          trial_end: string | null
          updated_at: string
        }
        Insert: {
          billing_account_id?: string | null
          cancel_at_period_end?: boolean | null
          created_at?: string
          id?: string
          status?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string | null
          updated_at?: string
        }
        Update: {
          billing_account_id?: string | null
          cancel_at_period_end?: boolean | null
          created_at?: string
          id?: string
          status?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_billing_account_id_fkey"
            columns: ["billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      tables: {
        Row: {
          created_at: string
          id: string
          is_active: boolean | null
          location_id: string
          qr_slug: string
          table_number: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          location_id: string
          qr_slug: string
          table_number: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          location_id?: string
          qr_slug?: string
          table_number?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tables_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_events: {
        Row: {
          created_at: string
          external_event_id: string
          id: string
          payload: Json
          processed: boolean | null
          processed_at: string | null
          provider_kind: Database["public"]["Enums"]["payment_provider_kind"]
        }
        Insert: {
          created_at?: string
          external_event_id: string
          id?: string
          payload: Json
          processed?: boolean | null
          processed_at?: string | null
          provider_kind: Database["public"]["Enums"]["payment_provider_kind"]
        }
        Update: {
          created_at?: string
          external_event_id?: string
          id?: string
          payload?: Json
          processed?: boolean | null
          processed_at?: string | null
          provider_kind?: Database["public"]["Enums"]["payment_provider_kind"]
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      expire_reservations: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      get_current_user_restaurant_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      has_active_subscription: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["staff_role"]
          _user_id: string
        }
        Returns: boolean
      }
      next_order_code: {
        Args: { p_restaurant_id: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "OWNER" | "MANAGER" | "CASHIER" | "KITCHEN"
      order_source: "QR" | "COUNTER"
      order_status: "NEW" | "PREPARING" | "READY" | "SERVED" | "CANCELLED"
      payment_method: "CARD" | "CASH"
      payment_provider_kind:
        | "MOCK"
        | "RAZORPAY"
        | "PAYSTACK"
        | "SQUARE"
        | "PAYPAL"
        | "CASH"
        | "MANUAL"
      payment_provider_status:
        | "PENDING"
        | "PROCESSING"
        | "PAID"
        | "FAILED"
        | "CANCELLED"
        | "REQUIRES_ACTION"
      payment_status: "REQUIRES_ACTION" | "PAID" | "REFUNDED" | "FAILED"
      staff_role:
        | "PLATFORM_ADMIN"
        | "OWNER"
        | "MANAGER"
        | "CASHIER"
        | "KITCHEN"
        | "WAITER"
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
      app_role: ["OWNER", "MANAGER", "CASHIER", "KITCHEN"],
      order_source: ["QR", "COUNTER"],
      order_status: ["NEW", "PREPARING", "READY", "SERVED", "CANCELLED"],
      payment_method: ["CARD", "CASH"],
      payment_provider_kind: [
        "MOCK",
        "RAZORPAY",
        "PAYSTACK",
        "SQUARE",
        "PAYPAL",
        "CASH",
        "MANUAL",
      ],
      payment_provider_status: [
        "PENDING",
        "PROCESSING",
        "PAID",
        "FAILED",
        "CANCELLED",
        "REQUIRES_ACTION",
      ],
      payment_status: ["REQUIRES_ACTION", "PAID", "REFUNDED", "FAILED"],
      staff_role: [
        "PLATFORM_ADMIN",
        "OWNER",
        "MANAGER",
        "CASHIER",
        "KITCHEN",
        "WAITER",
      ],
    },
  },
} as const
