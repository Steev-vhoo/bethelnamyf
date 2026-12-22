
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "attendance": {
                  Row: {
                    "member_id": string,"programme_id": string,"recorded_at": string,"recorded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "member_id": string,"programme_id": string,"recorded_at"?: string,"recorded_by"?: string | null
                  }
                  Update: {
                    "member_id"?: string,"programme_id"?: string,"recorded_at"?: string,"recorded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_programme_id_fkey"
      columns: ["programme_id"]
isOneToOne: false
      referencedRelation: "programmes"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor": string | null,"at": string,"id": number,"new_row": Json | null,"old_row": Json | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor"?: string | null,"at"?: string,"id"?: never,"new_row"?: Json | null,"old_row"?: Json | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor"?: string | null,"at"?: string,"id"?: never,"new_row"?: Json | null,"old_row"?: Json | null,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"dues_rates": {
                  Row: {
                    "amount_pesewas": number,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_pesewas": number,"year": number
                  }
                  Update: {
                    "amount_pesewas"?: number,"year"?: number
                  }
                  Relationships: [
                    
                  ]
                },"finance_entries": {
                  Row: {
                    "amount_pesewas": number,"description": string,"dues_member_id": string | null,"dues_year": number | null,"entry_date": string,"id": string,"kind": Database["public"]['Enums']["entry_kind"],"recorded_at": string,"recorded_by": string,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_pesewas": number,"description": string,"dues_member_id"?: string | null,"dues_year"?: number | null,"entry_date": string,"id"?: string,"kind": Database["public"]['Enums']["entry_kind"],"recorded_at"?: string,"recorded_by"?: string,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "amount_pesewas"?: number,"description"?: string,"dues_member_id"?: string | null,"dues_year"?: number | null,"entry_date"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["entry_kind"],"recorded_at"?: string,"recorded_by"?: string,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "finance_entries_dues_member_id_fkey"
      columns: ["dues_member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"members": {
                  Row: {
                    "adult_confirmed": boolean,"birth_day": number | null,"birth_month": number | null,"created_at": string,"feature_birthday": boolean,"first_name": string,"id": string,"joined_on": string | null,"last_name": string,"phone": string | null,"photo_consent": boolean,"status": Database["public"]['Enums']["member_status"],"team": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "adult_confirmed"?: boolean,"birth_day"?: number | null,"birth_month"?: number | null,"created_at"?: string,"feature_birthday"?: boolean,"first_name": string,"id"?: string,"joined_on"?: string | null,"last_name": string,"phone"?: string | null,"photo_consent"?: boolean,"status"?: Database["public"]['Enums']["member_status"],"team"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "adult_confirmed"?: boolean,"birth_day"?: number | null,"birth_month"?: number | null,"created_at"?: string,"feature_birthday"?: boolean,"first_name"?: string,"id"?: string,"joined_on"?: string | null,"last_name"?: string,"phone"?: string | null,"photo_consent"?: boolean,"status"?: Database["public"]['Enums']["member_status"],"team"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"programme_parts": {
                  Row: {
                    "created_at": string,"id": string,"member_id": string | null,"programme_id": string,"reply": Database["public"]['Enums']["part_reply"],"starts_at": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"member_id"?: string | null,"programme_id": string,"reply"?: Database["public"]['Enums']["part_reply"],"starts_at"?: string | null,"title": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"member_id"?: string | null,"programme_id"?: string,"reply"?: Database["public"]['Enums']["part_reply"],"starts_at"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "programme_parts_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "programme_parts_programme_id_fkey"
      columns: ["programme_id"]
isOneToOne: false
      referencedRelation: "programmes"
      referencedColumns: ["id"]
    }
                  ]
                },"programmes": {
                  Row: {
                    "created_at": string,"held_on": string,"id": string,"kind": Database["public"]['Enums']["programme_kind"],"published": boolean,"starts_at": string | null,"summary": string | null,"time_note": string | null,"title": string,"venue": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"held_on": string,"id"?: string,"kind"?: Database["public"]['Enums']["programme_kind"],"published"?: boolean,"starts_at"?: string | null,"summary"?: string | null,"time_note"?: string | null,"title": string,"venue"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"held_on"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["programme_kind"],"published"?: boolean,"starts_at"?: string | null,"summary"?: string | null,"time_note"?: string | null,"title"?: string,"venue"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"rsvps": {
                  Row: {
                    "created_at": string,"member_id": string,"programme_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"member_id": string,"programme_id": string
                  }
                  Update: {
                    "created_at"?: string,"member_id"?: string,"programme_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rsvps_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rsvps_programme_id_fkey"
      columns: ["programme_id"]
isOneToOne: false
      referencedRelation: "programmes"
      referencedColumns: ["id"]
    }
                  ]
                },"site_links": {
                  Row: {
                    "members_only": boolean,"name": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "members_only"?: boolean,"name": string,"url": string
                  }
                  Update: {
                    "members_only"?: boolean,"name"?: string,"url"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_permissions": {
                  Row: {
                    "granted_at": string,"granted_by": string | null,"permission": Database["public"]['Enums']["permission"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "granted_at"?: string,"granted_by"?: string | null,"permission": Database["public"]['Enums']["permission"],"user_id": string
                  }
                  Update: {
                    "granted_at"?: string,"granted_by"?: string | null,"permission"?: Database["public"]['Enums']["permission"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_roles": {
                  Row: {
                    "role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "role"?: Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  Update: {
                    "role"?: Database["public"]['Enums']["app_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "approve_member":
{ Args: { "existing_id"?: string,"request_id": string }; Returns: undefined
                           },
"birthdays_this_month":
{ Args: Record<PropertyKey, never>; Returns: {
              "birth_day": number,"birth_month": number,"first_name": string
            }[]
                           },
"can":
{ Args: { "p": Database["public"]['Enums']["permission"] }; Returns: boolean
                           },
"dues_paid":
{ Args: { "for_year": number }; Returns: {
              "member_id": string,"paid_pesewas": number
            }[]
                           },
"finance_month":
{ Args: { "month_start": string }; Returns: {
              "money_in": number,"money_out": number,"opening": number
            }[]
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_executive":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_member":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_super_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"my_dues":
{ Args: { "for_year": number }; Returns: {
              "due_pesewas": number,"paid_pesewas": number
            }[]
                           },
"my_member_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["app_role"]
                           },
"public_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"reply_to_part":
{ Args: { "accept": boolean,"part_id": string }; Returns: undefined
                           },
"request_to_join":
{ Args: { "birth_day": number,"birth_month": number,"feature_birthday": boolean,"first_name": string,"last_name": string,"over_18": boolean,"phone": string }; Returns: undefined
                           }
          }
          Enums: {
            "app_role": "member"|"executive"|"admin"|"super_admin","entry_kind": "income"|"expense","member_status": "waiting"|"active"|"away"|"declined","part_reply": "asked"|"confirmed"|"declined","permission": "fellowship_finances"|"shop_manager"|"shop_finances","programme_kind": "programme"|"social"|"church"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "app_role": ["member", "executive", "admin", "super_admin"],"entry_kind": ["income", "expense"],"member_status": ["waiting", "active", "away", "declined"],"part_reply": ["asked", "confirmed", "declined"],"permission": ["fellowship_finances", "shop_manager", "shop_finances"],"programme_kind": ["programme", "social", "church"]
          }
        }
} as const
