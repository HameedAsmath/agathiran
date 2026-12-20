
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
            "admin_alerts": {
                  Row: {
                    "body": string | null,"created_at": string,"dedupe_key": string,"district_id": number | null,"id": string,"kind": string,"request_id": string | null,"resolved_at": string | null,"resolved_by": string | null,"severity": Database["public"]['Enums']["alert_severity"],"title": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"dedupe_key": string,"district_id"?: number | null,"id"?: string,"kind": string,"request_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"severity"?: Database["public"]['Enums']["alert_severity"],"title": string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"dedupe_key"?: string,"district_id"?: number | null,"id"?: string,"kind"?: string,"request_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"severity"?: Database["public"]['Enums']["alert_severity"],"title"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_alerts_district_id_fkey"
      columns: ["district_id"]
isOneToOne: false
      referencedRelation: "districts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admin_alerts_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admin_alerts_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admin_alerts_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admin_alerts_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "admin_alerts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admin_alerts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admin_alerts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"admin_announcements": {
                  Row: {
                    "audience_filter": NonNullable<Json>,"body": string,"channels": (Database["public"]['Enums']["notification_channel"])[],"created_at": string,"created_by": string | null,"id": string,"idempotency_key": string,"recipient_count": number,"request_id": string | null,"sent_at": string | null,"status": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audience_filter"?: NonNullable<Json>,"body": string,"channels"?: (Database["public"]['Enums']["notification_channel"])[],"created_at"?: string,"created_by"?: string | null,"id"?: string,"idempotency_key": string,"recipient_count"?: number,"request_id"?: string | null,"sent_at"?: string | null,"status"?: string,"title": string
                  }
                  Update: {
                    "audience_filter"?: NonNullable<Json>,"body"?: string,"channels"?: (Database["public"]['Enums']["notification_channel"])[],"created_at"?: string,"created_by"?: string | null,"id"?: string,"idempotency_key"?: string,"recipient_count"?: number,"request_id"?: string | null,"sent_at"?: string | null,"status"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_announcements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admin_announcements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admin_announcements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "admin_announcements_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_usage": {
                  Row: {
                    "created_at": string,"id": number,"kind": string,"ok": boolean,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"kind": string,"ok"?: boolean,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"kind"?: string,"ok"?: boolean,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_usage_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_usage_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_usage_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"allocation_history": {
                  Row: {
                    "allocation_id": string,"changed_by": string | null,"created_at": string,"from_status": Database["public"]['Enums']["allocation_status"] | null,"id": number,"note": string | null,"to_status": Database["public"]['Enums']["allocation_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "allocation_id": string,"changed_by"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["allocation_status"] | null,"id"?: never,"note"?: string | null,"to_status": Database["public"]['Enums']["allocation_status"]
                  }
                  Update: {
                    "allocation_id"?: string,"changed_by"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["allocation_status"] | null,"id"?: never,"note"?: string | null,"to_status"?: Database["public"]['Enums']["allocation_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "allocation_history_allocation_id_fkey"
      columns: ["allocation_id"]
isOneToOne: false
      referencedRelation: "request_allocations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "allocation_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "allocation_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "allocation_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"allocation_withdrawals": {
                  Row: {
                    "allocation_id": string,"decided_at": string | null,"decided_by": string | null,"decision": string | null,"decision_note": string | null,"hours_before_event": number | null,"id": string,"is_late": boolean,"reason": string | null,"requested_at": string,"volunteer_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allocation_id": string,"decided_at"?: string | null,"decided_by"?: string | null,"decision"?: string | null,"decision_note"?: string | null,"hours_before_event"?: number | null,"id"?: string,"is_late"?: boolean,"reason"?: string | null,"requested_at"?: string,"volunteer_id": string
                  }
                  Update: {
                    "allocation_id"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision"?: string | null,"decision_note"?: string | null,"hours_before_event"?: number | null,"id"?: string,"is_late"?: boolean,"reason"?: string | null,"requested_at"?: string,"volunteer_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "allocation_withdrawals_allocation_id_fkey"
      columns: ["allocation_id"]
isOneToOne: false
      referencedRelation: "request_allocations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "allocation_withdrawals_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "allocation_withdrawals_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "allocation_withdrawals_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "allocation_withdrawals_volunteer_id_fkey"
      columns: ["volunteer_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "allocation_withdrawals_volunteer_id_fkey"
      columns: ["volunteer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "allocation_withdrawals_volunteer_id_fkey"
      columns: ["volunteer_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"announcement_recipients": {
                  Row: {
                    "announcement_id": string,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "announcement_id": string,"created_at"?: string,"user_id": string
                  }
                  Update: {
                    "announcement_id"?: string,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcement_recipients_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "admin_announcements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcement_recipients_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcement_recipients_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcement_recipients_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"app_settings": {
                  Row: {
                    "description": string | null,"is_public": boolean,"key": string,"updated_at": string,"updated_by": string | null,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"is_public"?: boolean,"key": string,"updated_at"?: string,"updated_by"?: string | null,"value": NonNullable<Json>
                  }
                  Update: {
                    "description"?: string | null,"is_public"?: boolean,"key"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "app_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "app_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "app_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"assistance_categories": {
                  Row: {
                    "created_at": string,"default_bring_en": string | null,"default_bring_ta": string | null,"description_en": string | null,"description_ta": string | null,"form_fields": (string)[],"icon": string,"id": number,"is_active": boolean,"key": string,"name_en": string,"name_ta": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"default_bring_en"?: string | null,"default_bring_ta"?: string | null,"description_en"?: string | null,"description_ta"?: string | null,"form_fields"?: (string)[],"icon"?: string,"id"?: never,"is_active"?: boolean,"key": string,"name_en": string,"name_ta": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"default_bring_en"?: string | null,"default_bring_ta"?: string | null,"description_en"?: string | null,"description_ta"?: string | null,"form_fields"?: (string)[],"icon"?: string,"id"?: never,"is_active"?: boolean,"key"?: string,"name_en"?: string,"name_ta"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"after_data": Json | null,"before_data": Json | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": number,"ip_address": unknown,"summary": string | null,"user_agent": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"after_data"?: Json | null,"before_data"?: Json | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: never,"ip_address"?: unknown,"summary"?: string | null,"user_agent"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"after_data"?: Json | null,"before_data"?: Json | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: never,"ip_address"?: unknown,"summary"?: string | null,"user_agent"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"comment_mentions": {
                  Row: {
                    "comment_id": string,"created_at": string,"mentioned_user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment_id": string,"created_at"?: string,"mentioned_user_id": string
                  }
                  Update: {
                    "comment_id"?: string,"created_at"?: string,"mentioned_user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comment_mentions_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "request_comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comment_mentions_mentioned_user_id_fkey"
      columns: ["mentioned_user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comment_mentions_mentioned_user_id_fkey"
      columns: ["mentioned_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comment_mentions_mentioned_user_id_fkey"
      columns: ["mentioned_user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"conversation_members": {
                  Row: {
                    "conversation_id": string,"joined_at": string,"last_read_at": string | null,"muted": boolean,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "conversation_id": string,"joined_at"?: string,"last_read_at"?: string | null,"muted"?: boolean,"role"?: string,"user_id": string
                  }
                  Update: {
                    "conversation_id"?: string,"joined_at"?: string,"last_read_at"?: string | null,"muted"?: boolean,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversation_members_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversation_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversation_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversation_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"kind": Database["public"]['Enums']["conversation_kind"],"last_message_at": string | null,"request_id": string | null,"title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["conversation_kind"],"last_message_at"?: string | null,"request_id"?: string | null,"title"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["conversation_kind"],"last_message_at"?: string | null,"request_id"?: string | null,"title"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "conversations_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    }
                  ]
                },"districts": {
                  Row: {
                    "created_at": string,"id": number,"is_active": boolean,"name_en": string,"name_ta": string,"state": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"is_active"?: boolean,"name_en": string,"name_ta": string,"state"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"is_active"?: boolean,"name_en"?: string,"name_ta"?: string,"state"?: string
                  }
                  Relationships: [
                    
                  ]
                },"document_access_logs": {
                  Row: {
                    "accessed_by": string | null,"action": string,"created_at": string,"document_id": string,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "accessed_by"?: string | null,"action": string,"created_at"?: string,"document_id": string,"id"?: never
                  }
                  Update: {
                    "accessed_by"?: string | null,"action"?: string,"created_at"?: string,"document_id"?: string,"id"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_access_logs_accessed_by_fkey"
      columns: ["accessed_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "document_access_logs_accessed_by_fkey"
      columns: ["accessed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "document_access_logs_accessed_by_fkey"
      columns: ["accessed_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "document_access_logs_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "uploaded_documents"
      referencedColumns: ["id"]
    }
                  ]
                },"email_delivery_logs": {
                  Row: {
                    "announcement_id": string | null,"attempts": number,"created_at": string,"error": string | null,"id": string,"notification_id": string | null,"provider": string,"provider_message_id": string | null,"status": Database["public"]['Enums']["delivery_status"],"subject": string,"template": string,"to_email": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "announcement_id"?: string | null,"attempts"?: number,"created_at"?: string,"error"?: string | null,"id"?: string,"notification_id"?: string | null,"provider": string,"provider_message_id"?: string | null,"status"?: Database["public"]['Enums']["delivery_status"],"subject": string,"template": string,"to_email": string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "announcement_id"?: string | null,"attempts"?: number,"created_at"?: string,"error"?: string | null,"id"?: string,"notification_id"?: string | null,"provider"?: string,"provider_message_id"?: string | null,"status"?: Database["public"]['Enums']["delivery_status"],"subject"?: string,"template"?: string,"to_email"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "email_delivery_logs_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "admin_announcements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "email_delivery_logs_notification_id_fkey"
      columns: ["notification_id"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "email_delivery_logs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "email_delivery_logs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "email_delivery_logs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"external_assignments": {
                  Row: {
                    "assigned_on": string,"cancelled_at": string | null,"created_at": string,"id": string,"notes": string | null,"person_name": string,"person_phone": string | null,"recorded_by": string | null,"request_date_id": string,"request_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_on"?: string,"cancelled_at"?: string | null,"created_at"?: string,"id"?: string,"notes"?: string | null,"person_name": string,"person_phone"?: string | null,"recorded_by"?: string | null,"request_date_id": string,"request_id": string
                  }
                  Update: {
                    "assigned_on"?: string,"cancelled_at"?: string | null,"created_at"?: string,"id"?: string,"notes"?: string | null,"person_name"?: string,"person_phone"?: string | null,"recorded_by"?: string | null,"request_date_id"?: string,"request_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "external_assignments_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "external_assignments_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "external_assignments_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "external_assignments_request_date_id_fkey"
      columns: ["request_date_id"]
isOneToOne: false
      referencedRelation: "request_date_fill"
      referencedColumns: ["request_date_id"]
    },{
      foreignKeyName: "external_assignments_request_date_id_fkey"
      columns: ["request_date_id"]
isOneToOne: false
      referencedRelation: "request_dates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "external_assignments_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    }
                  ]
                },"feedback": {
                  Row: {
                    "consent_given": boolean,"created_at": string,"created_by": string | null,"display_name": string | null,"id": string,"is_featured": boolean,"is_visible": boolean,"person": string,"quote_en": string | null,"quote_ta": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consent_given": boolean,"created_at"?: string,"created_by"?: string | null,"display_name"?: string | null,"id"?: string,"is_featured"?: boolean,"is_visible"?: boolean,"person"?: string,"quote_en"?: string | null,"quote_ta"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "consent_given"?: boolean,"created_at"?: string,"created_by"?: string | null,"display_name"?: string | null,"id"?: string,"is_featured"?: boolean,"is_visible"?: boolean,"person"?: string,"quote_en"?: string | null,"quote_ta"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "feedback_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "feedback_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "feedback_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"generated_posters": {
                  Row: {
                    "created_at": string,"created_by": string | null,"format": string,"id": string,"locale": string,"overrides": NonNullable<Json>,"request_id": string,"storage_path": string | null,"template_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"format": string,"id"?: string,"locale": string,"overrides"?: NonNullable<Json>,"request_id": string,"storage_path"?: string | null,"template_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"format"?: string,"id"?: string,"locale"?: string,"overrides"?: NonNullable<Json>,"request_id"?: string,"storage_path"?: string | null,"template_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "generated_posters_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "generated_posters_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "generated_posters_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "generated_posters_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "generated_posters_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "poster_templates"
      referencedColumns: ["id"]
    }
                  ]
                },"languages": {
                  Row: {
                    "code": string,"is_active": boolean,"name_en": string,"name_ta": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"is_active"?: boolean,"name_en": string,"name_ta": string,"sort_order"?: number
                  }
                  Update: {
                    "code"?: string,"is_active"?: boolean,"name_en"?: string,"name_ta"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"messages": {
                  Row: {
                    "announcement_id": string | null,"body": string,"conversation_id": string,"created_at": string,"deleted_at": string | null,"edited_at": string | null,"id": string,"sender_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "announcement_id"?: string | null,"body": string,"conversation_id": string,"created_at"?: string,"deleted_at"?: string | null,"edited_at"?: string | null,"id"?: string,"sender_id"?: string | null
                  }
                  Update: {
                    "announcement_id"?: string | null,"body"?: string,"conversation_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"edited_at"?: string | null,"id"?: string,"sender_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_announcement_fk"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "admin_announcements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"notification_preferences": {
                  Row: {
                    "announcements": boolean,"direct_messages": boolean,"email_enabled": boolean,"mentions": boolean,"new_requests": boolean,"push_enabled": boolean,"quiet_hours_end": string | null,"quiet_hours_start": string | null,"reminders": boolean,"updated_at": string,"urgent_requests": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "announcements"?: boolean,"direct_messages"?: boolean,"email_enabled"?: boolean,"mentions"?: boolean,"new_requests"?: boolean,"push_enabled"?: boolean,"quiet_hours_end"?: string | null,"quiet_hours_start"?: string | null,"reminders"?: boolean,"updated_at"?: string,"urgent_requests"?: boolean,"user_id": string
                  }
                  Update: {
                    "announcements"?: boolean,"direct_messages"?: boolean,"email_enabled"?: boolean,"mentions"?: boolean,"new_requests"?: boolean,"push_enabled"?: boolean,"quiet_hours_end"?: string | null,"quiet_hours_start"?: string | null,"reminders"?: boolean,"updated_at"?: string,"urgent_requests"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "actor_id": string | null,"body": string | null,"created_at": string,"dedupe_key": string | null,"dispatched_at": string | null,"id": string,"link_path": string | null,"params": NonNullable<Json>,"read_at": string | null,"request_id": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"body"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"dispatched_at"?: string | null,"id"?: string,"link_path"?: string | null,"params"?: NonNullable<Json>,"read_at"?: string | null,"request_id"?: string | null,"title": string,"type": string,"user_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"body"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"dispatched_at"?: string | null,"id"?: string,"link_path"?: string | null,"params"?: NonNullable<Json>,"read_at"?: string | null,"request_id"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "notifications_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"onboarding_drafts": {
                  Row: {
                    "data": NonNullable<Json>,"step": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "data"?: NonNullable<Json>,"step"?: number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "data"?: NonNullable<Json>,"step"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "onboarding_drafts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "onboarding_drafts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "onboarding_drafts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"permissions": {
                  Row: {
                    "created_at": string,"description": string | null,"is_sensitive": boolean,"key": string,"label": string,"module": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"is_sensitive"?: boolean,"key": string,"label": string,"module": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"is_sensitive"?: boolean,"key"?: string,"label"?: string,"module"?: string
                  }
                  Relationships: [
                    
                  ]
                },"poster_images": {
                  Row: {
                    "category_id": number | null,"created_at": string,"id": string,"is_default": boolean,"label": string,"storage_path": string,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id"?: number | null,"created_at"?: string,"id"?: string,"is_default"?: boolean,"label"?: string,"storage_path": string,"uploaded_by"?: string | null
                  }
                  Update: {
                    "category_id"?: number | null,"created_at"?: string,"id"?: string,"is_default"?: boolean,"label"?: string,"storage_path"?: string,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "poster_images_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "assistance_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "poster_images_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "poster_images_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "poster_images_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"poster_templates": {
                  Row: {
                    "config": NonNullable<Json>,"created_at": string,"created_by": string | null,"id": string,"is_active": boolean,"is_default": boolean,"key": string,"layout": string,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "config"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"is_default"?: boolean,"key": string,"layout": string,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "config"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"is_default"?: boolean,"key"?: string,"layout"?: string,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "poster_templates_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "poster_templates_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "poster_templates_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "account_status": Database["public"]['Enums']["account_status"],"approved_at": string | null,"approved_by": string | null,"archived_at": string | null,"archived_by": string | null,"avatar_path": string | null,"created_at": string,"display_name": string | null,"email": string | null,"engagement_level": Database["public"]['Enums']["engagement_level"],"full_name": string,"id": string,"last_login_at": string | null,"last_seen_at": string | null,"login_count": number,"onboarding_done_at": string | null,"onboarding_step": number,"preferred_locale": string,"privacy_accepted_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_status"?: Database["public"]['Enums']["account_status"],"approved_at"?: string | null,"approved_by"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"avatar_path"?: string | null,"created_at"?: string,"display_name"?: string | null,"email"?: string | null,"engagement_level"?: Database["public"]['Enums']["engagement_level"],"full_name"?: string,"id": string,"last_login_at"?: string | null,"last_seen_at"?: string | null,"login_count"?: number,"onboarding_done_at"?: string | null,"onboarding_step"?: number,"preferred_locale"?: string,"privacy_accepted_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "account_status"?: Database["public"]['Enums']["account_status"],"approved_at"?: string | null,"approved_by"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"avatar_path"?: string | null,"created_at"?: string,"display_name"?: string | null,"email"?: string | null,"engagement_level"?: Database["public"]['Enums']["engagement_level"],"full_name"?: string,"id"?: string,"last_login_at"?: string | null,"last_seen_at"?: string | null,"login_count"?: number,"onboarding_done_at"?: string | null,"onboarding_step"?: number,"preferred_locale"?: string,"privacy_accepted_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "profiles_archived_by_fkey"
      columns: ["archived_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_archived_by_fkey"
      columns: ["archived_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_archived_by_fkey"
      columns: ["archived_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"push_delivery_logs": {
                  Row: {
                    "created_at": string,"error": string | null,"http_status": number | null,"id": number,"notification_id": string | null,"status": Database["public"]['Enums']["delivery_status"],"subscription_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"error"?: string | null,"http_status"?: number | null,"id"?: never,"notification_id"?: string | null,"status": Database["public"]['Enums']["delivery_status"],"subscription_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"error"?: string | null,"http_status"?: number | null,"id"?: never,"notification_id"?: string | null,"status"?: Database["public"]['Enums']["delivery_status"],"subscription_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_delivery_logs_notification_id_fkey"
      columns: ["notification_id"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "push_delivery_logs_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "push_subscriptions"
      referencedColumns: ["id"]
    }
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth_secret": string,"created_at": string,"endpoint": string,"failure_count": number,"id": string,"last_success_at": string | null,"p256dh": string,"platform": string | null,"revoked_at": string | null,"user_agent": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth_secret": string,"created_at"?: string,"endpoint": string,"failure_count"?: number,"id"?: string,"last_success_at"?: string | null,"p256dh": string,"platform"?: string | null,"revoked_at"?: string | null,"user_agent"?: string | null,"user_id": string
                  }
                  Update: {
                    "auth_secret"?: string,"created_at"?: string,"endpoint"?: string,"failure_count"?: number,"id"?: string,"last_success_at"?: string | null,"p256dh"?: string,"platform"?: string | null,"revoked_at"?: string | null,"user_agent"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"request_allocations": {
                  Row: {
                    "allocated_at": string,"allocated_by": string | null,"created_at": string,"decline_reason": string | null,"hours_contributed": number | null,"id": string,"interest_id": string | null,"is_backup": boolean,"request_date_id": string,"request_id": string,"responded_at": string | null,"status": Database["public"]['Enums']["allocation_status"],"updated_at": string,"volunteer_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allocated_at"?: string,"allocated_by"?: string | null,"created_at"?: string,"decline_reason"?: string | null,"hours_contributed"?: number | null,"id"?: string,"interest_id"?: string | null,"is_backup"?: boolean,"request_date_id": string,"request_id": string,"responded_at"?: string | null,"status"?: Database["public"]['Enums']["allocation_status"],"updated_at"?: string,"volunteer_id": string
                  }
                  Update: {
                    "allocated_at"?: string,"allocated_by"?: string | null,"created_at"?: string,"decline_reason"?: string | null,"hours_contributed"?: number | null,"id"?: string,"interest_id"?: string | null,"is_backup"?: boolean,"request_date_id"?: string,"request_id"?: string,"responded_at"?: string | null,"status"?: Database["public"]['Enums']["allocation_status"],"updated_at"?: string,"volunteer_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "request_allocations_allocated_by_fkey"
      columns: ["allocated_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_allocations_allocated_by_fkey"
      columns: ["allocated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_allocations_allocated_by_fkey"
      columns: ["allocated_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "request_allocations_interest_id_fkey"
      columns: ["interest_id"]
isOneToOne: false
      referencedRelation: "request_interests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_allocations_request_date_id_fkey"
      columns: ["request_date_id"]
isOneToOne: false
      referencedRelation: "request_date_fill"
      referencedColumns: ["request_date_id"]
    },{
      foreignKeyName: "request_allocations_request_date_id_fkey"
      columns: ["request_date_id"]
isOneToOne: false
      referencedRelation: "request_dates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_allocations_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_allocations_volunteer_id_fkey"
      columns: ["volunteer_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_allocations_volunteer_id_fkey"
      columns: ["volunteer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_allocations_volunteer_id_fkey"
      columns: ["volunteer_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"request_comments": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"deleted_at": string | null,"deleted_by": string | null,"edited_at": string | null,"id": string,"is_pinned": boolean,"parent_id": string | null,"request_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"body": string,"created_at"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"edited_at"?: string | null,"id"?: string,"is_pinned"?: boolean,"parent_id"?: string | null,"request_id": string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"edited_at"?: string | null,"id"?: string,"is_pinned"?: boolean,"parent_id"?: string | null,"request_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "request_comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "request_comments_deleted_by_fkey"
      columns: ["deleted_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_comments_deleted_by_fkey"
      columns: ["deleted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_comments_deleted_by_fkey"
      columns: ["deleted_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "request_comments_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "request_comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_comments_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    }
                  ]
                },"request_completion_records": {
                  Row: {
                    "confirmed_at": string,"confirmed_by": string | null,"id": string,"outcome": string,"people_helped": number | null,"reason": string | null,"request_date_id": string | null,"request_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_at"?: string,"confirmed_by"?: string | null,"id"?: string,"outcome": string,"people_helped"?: number | null,"reason"?: string | null,"request_date_id"?: string | null,"request_id": string
                  }
                  Update: {
                    "confirmed_at"?: string,"confirmed_by"?: string | null,"id"?: string,"outcome"?: string,"people_helped"?: number | null,"reason"?: string | null,"request_date_id"?: string | null,"request_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "request_completion_records_confirmed_by_fkey"
      columns: ["confirmed_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_completion_records_confirmed_by_fkey"
      columns: ["confirmed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_completion_records_confirmed_by_fkey"
      columns: ["confirmed_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "request_completion_records_request_date_id_fkey"
      columns: ["request_date_id"]
isOneToOne: false
      referencedRelation: "request_date_fill"
      referencedColumns: ["request_date_id"]
    },{
      foreignKeyName: "request_completion_records_request_date_id_fkey"
      columns: ["request_date_id"]
isOneToOne: false
      referencedRelation: "request_dates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_completion_records_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    }
                  ]
                },"request_dates": {
                  Row: {
                    "arrival_time": string | null,"created_at": string,"end_time": string | null,"gate_close_time": string | null,"id": string,"note": string | null,"on_date": string,"request_id": string,"sort_order": number,"start_time": string | null,"status": Database["public"]['Enums']["request_date_status"],"subject": string | null,"updated_at": string,"volunteers_needed": number | null,"writing_language": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "arrival_time"?: string | null,"created_at"?: string,"end_time"?: string | null,"gate_close_time"?: string | null,"id"?: string,"note"?: string | null,"on_date": string,"request_id": string,"sort_order"?: number,"start_time"?: string | null,"status"?: Database["public"]['Enums']["request_date_status"],"subject"?: string | null,"updated_at"?: string,"volunteers_needed"?: number | null,"writing_language"?: string | null
                  }
                  Update: {
                    "arrival_time"?: string | null,"created_at"?: string,"end_time"?: string | null,"gate_close_time"?: string | null,"id"?: string,"note"?: string | null,"on_date"?: string,"request_id"?: string,"sort_order"?: number,"start_time"?: string | null,"status"?: Database["public"]['Enums']["request_date_status"],"subject"?: string | null,"updated_at"?: string,"volunteers_needed"?: number | null,"writing_language"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "request_dates_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_dates_writing_language_fkey"
      columns: ["writing_language"]
isOneToOne: false
      referencedRelation: "languages"
      referencedColumns: ["code"]
    }
                  ]
                },"request_interest_dates": {
                  Row: {
                    "created_at": string,"interest_id": string,"request_date_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"interest_id": string,"request_date_id": string
                  }
                  Update: {
                    "created_at"?: string,"interest_id"?: string,"request_date_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "request_interest_dates_interest_id_fkey"
      columns: ["interest_id"]
isOneToOne: false
      referencedRelation: "request_interests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_interest_dates_request_date_id_fkey"
      columns: ["request_date_id"]
isOneToOne: false
      referencedRelation: "request_date_fill"
      referencedColumns: ["request_date_id"]
    },{
      foreignKeyName: "request_interest_dates_request_date_id_fkey"
      columns: ["request_date_id"]
isOneToOne: false
      referencedRelation: "request_dates"
      referencedColumns: ["id"]
    }
                  ]
                },"request_interests": {
                  Row: {
                    "acknowledged_reminder": boolean,"created_at": string,"id": string,"message": string | null,"request_id": string,"staff_seen_at": string | null,"status": Database["public"]['Enums']["interest_status"],"updated_at": string,"volunteer_id": string,"withdraw_reason": string | null,"withdrawn_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "acknowledged_reminder"?: boolean,"created_at"?: string,"id"?: string,"message"?: string | null,"request_id": string,"staff_seen_at"?: string | null,"status"?: Database["public"]['Enums']["interest_status"],"updated_at"?: string,"volunteer_id": string,"withdraw_reason"?: string | null,"withdrawn_at"?: string | null
                  }
                  Update: {
                    "acknowledged_reminder"?: boolean,"created_at"?: string,"id"?: string,"message"?: string | null,"request_id"?: string,"staff_seen_at"?: string | null,"status"?: Database["public"]['Enums']["interest_status"],"updated_at"?: string,"volunteer_id"?: string,"withdraw_reason"?: string | null,"withdrawn_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "request_interests_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_interests_volunteer_id_fkey"
      columns: ["volunteer_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_interests_volunteer_id_fkey"
      columns: ["volunteer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_interests_volunteer_id_fkey"
      columns: ["volunteer_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"request_private_details": {
                  Row: {
                    "beneficiary_gender": string | null,"beneficiary_name": string | null,"contact_name": string | null,"contact_phone": string | null,"contact_relationship": string | null,"disability_notes": string | null,"internal_notes": string | null,"request_id": string,"share_contact_with_allocated": boolean,"source_text": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "beneficiary_gender"?: string | null,"beneficiary_name"?: string | null,"contact_name"?: string | null,"contact_phone"?: string | null,"contact_relationship"?: string | null,"disability_notes"?: string | null,"internal_notes"?: string | null,"request_id": string,"share_contact_with_allocated"?: boolean,"source_text"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "beneficiary_gender"?: string | null,"beneficiary_name"?: string | null,"contact_name"?: string | null,"contact_phone"?: string | null,"contact_relationship"?: string | null,"disability_notes"?: string | null,"internal_notes"?: string | null,"request_id"?: string,"share_contact_with_allocated"?: boolean,"source_text"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "request_private_details_request_id_fkey"
      columns: ["request_id"]
isOneToOne: true
      referencedRelation: "requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_private_details_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_private_details_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_private_details_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"request_requirements": {
                  Row: {
                    "created_at": string,"id": string,"is_mandatory": boolean,"kind": string,"request_id": string,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_mandatory"?: boolean,"kind": string,"request_id": string,"value": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_mandatory"?: boolean,"kind"?: string,"request_id"?: string,"value"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "request_requirements_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    }
                  ]
                },"request_share_events": {
                  Row: {
                    "channel": string,"created_at": string,"id": number,"request_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "channel": string,"created_at"?: string,"id"?: never,"request_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "channel"?: string,"created_at"?: string,"id"?: never,"request_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "request_share_events_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_share_events_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_share_events_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_share_events_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"request_status_history": {
                  Row: {
                    "changed_by": string | null,"created_at": string,"from_status": Database["public"]['Enums']["request_status"] | null,"id": number,"note": string | null,"request_id": string,"to_status": Database["public"]['Enums']["request_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_by"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["request_status"] | null,"id"?: never,"note"?: string | null,"request_id": string,"to_status": Database["public"]['Enums']["request_status"]
                  }
                  Update: {
                    "changed_by"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["request_status"] | null,"id"?: never,"note"?: string | null,"request_id"?: string,"to_status"?: Database["public"]['Enums']["request_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "request_status_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_status_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_status_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "request_status_history_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    }
                  ]
                },"requests": {
                  Row: {
                    "archived_at": string | null,"area": string | null,"category_id": number,"city": string | null,"class_course": string | null,"closed_at": string | null,"closed_by": string | null,"content_language": string,"created_at": string,"created_by": string | null,"created_via": string,"default_arrival_time": string | null,"default_end_time": string | null,"default_gate_close_time": string | null,"default_start_time": string | null,"deleted_at": string | null,"description": string | null,"district_id": number | null,"duplicated_from": string | null,"exam_name": string | null,"exam_rules": string | null,"exam_type": string | null,"first_date": string | null,"full_address": string | null,"id": string,"is_recurring": boolean,"last_date": string | null,"location_id": number | null,"maps_url": string | null,"pages_or_material": string | null,"place_name": string | null,"preferred_gender": string | null,"public_note": string | null,"published_at": string | null,"published_by": string | null,"recurrence_rule": string | null,"service_mode": string,"slug": string,"special_instructions": string | null,"status": Database["public"]['Enums']["request_status"],"subject": string | null,"time_notes": string | null,"title": string,"travel_from": string | null,"travel_mode": string | null,"travel_to": string | null,"trusted_only": boolean,"updated_at": string,"updated_by": string | null,"urgency": Database["public"]['Enums']["urgency_level"],"volunteers_needed": number,"what_to_bring": string | null,"writing_language": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"area"?: string | null,"category_id": number,"city"?: string | null,"class_course"?: string | null,"closed_at"?: string | null,"closed_by"?: string | null,"content_language"?: string,"created_at"?: string,"created_by"?: string | null,"created_via"?: string,"default_arrival_time"?: string | null,"default_end_time"?: string | null,"default_gate_close_time"?: string | null,"default_start_time"?: string | null,"deleted_at"?: string | null,"description"?: string | null,"district_id"?: number | null,"duplicated_from"?: string | null,"exam_name"?: string | null,"exam_rules"?: string | null,"exam_type"?: string | null,"first_date"?: string | null,"full_address"?: string | null,"id"?: string,"is_recurring"?: boolean,"last_date"?: string | null,"location_id"?: number | null,"maps_url"?: string | null,"pages_or_material"?: string | null,"place_name"?: string | null,"preferred_gender"?: string | null,"public_note"?: string | null,"published_at"?: string | null,"published_by"?: string | null,"recurrence_rule"?: string | null,"service_mode"?: string,"slug"?: string,"special_instructions"?: string | null,"status"?: Database["public"]['Enums']["request_status"],"subject"?: string | null,"time_notes"?: string | null,"title": string,"travel_from"?: string | null,"travel_mode"?: string | null,"travel_to"?: string | null,"trusted_only"?: boolean,"updated_at"?: string,"updated_by"?: string | null,"urgency"?: Database["public"]['Enums']["urgency_level"],"volunteers_needed"?: number,"what_to_bring"?: string | null,"writing_language"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"area"?: string | null,"category_id"?: number,"city"?: string | null,"class_course"?: string | null,"closed_at"?: string | null,"closed_by"?: string | null,"content_language"?: string,"created_at"?: string,"created_by"?: string | null,"created_via"?: string,"default_arrival_time"?: string | null,"default_end_time"?: string | null,"default_gate_close_time"?: string | null,"default_start_time"?: string | null,"deleted_at"?: string | null,"description"?: string | null,"district_id"?: number | null,"duplicated_from"?: string | null,"exam_name"?: string | null,"exam_rules"?: string | null,"exam_type"?: string | null,"first_date"?: string | null,"full_address"?: string | null,"id"?: string,"is_recurring"?: boolean,"last_date"?: string | null,"location_id"?: number | null,"maps_url"?: string | null,"pages_or_material"?: string | null,"place_name"?: string | null,"preferred_gender"?: string | null,"public_note"?: string | null,"published_at"?: string | null,"published_by"?: string | null,"recurrence_rule"?: string | null,"service_mode"?: string,"slug"?: string,"special_instructions"?: string | null,"status"?: Database["public"]['Enums']["request_status"],"subject"?: string | null,"time_notes"?: string | null,"title"?: string,"travel_from"?: string | null,"travel_mode"?: string | null,"travel_to"?: string | null,"trusted_only"?: boolean,"updated_at"?: string,"updated_by"?: string | null,"urgency"?: Database["public"]['Enums']["urgency_level"],"volunteers_needed"?: number,"what_to_bring"?: string | null,"writing_language"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "requests_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "assistance_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requests_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requests_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requests_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "requests_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requests_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requests_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "requests_district_id_fkey"
      columns: ["district_id"]
isOneToOne: false
      referencedRelation: "districts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requests_duplicated_from_fkey"
      columns: ["duplicated_from"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requests_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "supported_locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requests_published_by_fkey"
      columns: ["published_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requests_published_by_fkey"
      columns: ["published_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requests_published_by_fkey"
      columns: ["published_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "requests_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requests_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requests_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "requests_writing_language_fkey"
      columns: ["writing_language"]
isOneToOne: false
      referencedRelation: "languages"
      referencedColumns: ["code"]
    }
                  ]
                },"role_permissions": {
                  Row: {
                    "created_at": string,"granted_by": string | null,"permission_key": string,"role_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"granted_by"?: string | null,"permission_key": string,"role_id": string
                  }
                  Update: {
                    "created_at"?: string,"granted_by"?: string | null,"permission_key"?: string,"role_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "role_permissions_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "role_permissions_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "role_permissions_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "role_permissions_permission_key_fkey"
      columns: ["permission_key"]
isOneToOne: false
      referencedRelation: "permissions"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "role_permissions_role_id_fkey"
      columns: ["role_id"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["id"]
    }
                  ]
                },"roles": {
                  Row: {
                    "created_at": string,"created_by": string | null,"deleted_at": string | null,"description": string | null,"id": string,"is_staff": boolean,"is_system": boolean,"key": string,"name": string,"name_ta": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"is_staff"?: boolean,"is_system"?: boolean,"key": string,"name": string,"name_ta"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"is_staff"?: boolean,"is_system"?: boolean,"key"?: string,"name"?: string,"name_ta"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "roles_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "roles_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "roles_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"supported_locations": {
                  Row: {
                    "created_at": string,"district_id": number,"id": number,"is_active": boolean,"name_en": string,"name_ta": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"district_id": number,"id"?: never,"is_active"?: boolean,"name_en": string,"name_ta": string
                  }
                  Update: {
                    "created_at"?: string,"district_id"?: number,"id"?: never,"is_active"?: boolean,"name_en"?: string,"name_ta"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "supported_locations_district_id_fkey"
      columns: ["district_id"]
isOneToOne: false
      referencedRelation: "districts"
      referencedColumns: ["id"]
    }
                  ]
                },"suspicious_user_flags": {
                  Row: {
                    "flagged_at": string,"flagged_by": string | null,"id": string,"internal_message": string | null,"reason": string,"resolution_note": string | null,"resolved_at": string | null,"resolved_by": string | null,"status": Database["public"]['Enums']["flag_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "flagged_at"?: string,"flagged_by"?: string | null,"id"?: string,"internal_message"?: string | null,"reason": string,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["flag_status"],"user_id": string
                  }
                  Update: {
                    "flagged_at"?: string,"flagged_by"?: string | null,"id"?: string,"internal_message"?: string | null,"reason"?: string,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["flag_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "suspicious_user_flags_flagged_by_fkey"
      columns: ["flagged_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suspicious_user_flags_flagged_by_fkey"
      columns: ["flagged_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suspicious_user_flags_flagged_by_fkey"
      columns: ["flagged_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "suspicious_user_flags_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suspicious_user_flags_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suspicious_user_flags_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "suspicious_user_flags_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suspicious_user_flags_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suspicious_user_flags_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"tags": {
                  Row: {
                    "color": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"description": string | null,"id": string,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "color"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tags_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tags_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tags_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"uploaded_documents": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"kind": Database["public"]['Enums']["document_kind"],"mime_type": string,"original_name": string | null,"owner_id": string,"retain_until": string | null,"review_note": string | null,"review_status": Database["public"]['Enums']["verification_status"],"reviewed_at": string | null,"reviewed_by": string | null,"size_bytes": number,"storage_bucket": string,"storage_path": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["document_kind"],"mime_type": string,"original_name"?: string | null,"owner_id": string,"retain_until"?: string | null,"review_note"?: string | null,"review_status"?: Database["public"]['Enums']["verification_status"],"reviewed_at"?: string | null,"reviewed_by"?: string | null,"size_bytes": number,"storage_bucket"?: string,"storage_path": string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["document_kind"],"mime_type"?: string,"original_name"?: string | null,"owner_id"?: string,"retain_until"?: string | null,"review_note"?: string | null,"review_status"?: Database["public"]['Enums']["verification_status"],"reviewed_at"?: string | null,"reviewed_by"?: string | null,"size_bytes"?: number,"storage_bucket"?: string,"storage_path"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "uploaded_documents_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "uploaded_documents_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "uploaded_documents_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "uploaded_documents_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "uploaded_documents_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "uploaded_documents_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"user_activity_events": {
                  Row: {
                    "created_at": string,"event_type": string,"id": number,"meta": NonNullable<Json>,"request_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_type": string,"id"?: never,"meta"?: NonNullable<Json>,"request_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"event_type"?: string,"id"?: never,"meta"?: NonNullable<Json>,"request_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_activity_events_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_activity_events_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_activity_events_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_activity_events_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"user_login_sessions": {
                  Row: {
                    "auth_session_id": string | null,"ended_at": string | null,"id": string,"is_pwa": boolean,"last_seen_at": string,"started_at": string,"user_agent": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth_session_id"?: string | null,"ended_at"?: string | null,"id"?: string,"is_pwa"?: boolean,"last_seen_at"?: string,"started_at"?: string,"user_agent"?: string | null,"user_id": string
                  }
                  Update: {
                    "auth_session_id"?: string | null,"ended_at"?: string | null,"id"?: string,"is_pwa"?: boolean,"last_seen_at"?: string,"started_at"?: string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_login_sessions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_login_sessions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_login_sessions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"user_permissions": {
                  Row: {
                    "created_at": string,"granted_by": string | null,"id": string,"permission_key": string,"scope_district_id": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"granted_by"?: string | null,"id"?: string,"permission_key": string,"scope_district_id"?: number | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"granted_by"?: string | null,"id"?: string,"permission_key"?: string,"scope_district_id"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_permissions_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_permissions_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_permissions_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "user_permissions_permission_key_fkey"
      columns: ["permission_key"]
isOneToOne: false
      referencedRelation: "permissions"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "user_permissions_scope_district_id_fkey"
      columns: ["scope_district_id"]
isOneToOne: false
      referencedRelation: "districts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_permissions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_permissions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_permissions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"user_roles": {
                  Row: {
                    "assigned_by": string | null,"created_at": string,"id": string,"role_id": string,"scope_district_id": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_by"?: string | null,"created_at"?: string,"id"?: string,"role_id": string,"scope_district_id"?: number | null,"user_id": string
                  }
                  Update: {
                    "assigned_by"?: string | null,"created_at"?: string,"id"?: string,"role_id"?: string,"scope_district_id"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_roles_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_roles_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_roles_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "user_roles_role_id_fkey"
      columns: ["role_id"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_roles_scope_district_id_fkey"
      columns: ["scope_district_id"]
isOneToOne: false
      referencedRelation: "districts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_roles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_roles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_roles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"user_status_history": {
                  Row: {
                    "changed_by": string | null,"created_at": string,"from_status": Database["public"]['Enums']["account_status"] | null,"id": number,"reason": string | null,"to_status": Database["public"]['Enums']["account_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_by"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["account_status"] | null,"id"?: never,"reason"?: string | null,"to_status": Database["public"]['Enums']["account_status"],"user_id": string
                  }
                  Update: {
                    "changed_by"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["account_status"] | null,"id"?: never,"reason"?: string | null,"to_status"?: Database["public"]['Enums']["account_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_status_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_status_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_status_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "user_status_history_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_status_history_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_status_history_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"user_tag_assignments": {
                  Row: {
                    "assigned_by": string | null,"created_at": string,"tag_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_by"?: string | null,"created_at"?: string,"tag_id": string,"user_id": string
                  }
                  Update: {
                    "assigned_by"?: string | null,"created_at"?: string,"tag_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_tag_assignments_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_tag_assignments_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_tag_assignments_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "user_tag_assignments_tag_id_fkey"
      columns: ["tag_id"]
isOneToOne: false
      referencedRelation: "tag_usage"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_tag_assignments_tag_id_fkey"
      columns: ["tag_id"]
isOneToOne: false
      referencedRelation: "tags"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_tag_assignments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_tag_assignments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_tag_assignments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"volunteer_availability_dates": {
                  Row: {
                    "available": boolean,"created_at": string,"id": number,"note": string | null,"on_date": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "available": boolean,"created_at"?: string,"id"?: never,"note"?: string | null,"on_date": string,"user_id": string
                  }
                  Update: {
                    "available"?: boolean,"created_at"?: string,"id"?: never,"note"?: string | null,"on_date"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "volunteer_availability_dates_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_availability_dates_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_availability_dates_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"volunteer_categories": {
                  Row: {
                    "category_id": number,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": number,"created_at"?: string,"user_id": string
                  }
                  Update: {
                    "category_id"?: number,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "volunteer_categories_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "assistance_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_categories_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_categories_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_categories_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"volunteer_districts": {
                  Row: {
                    "created_at": string,"district_id": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"district_id": number,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"district_id"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "volunteer_districts_district_id_fkey"
      columns: ["district_id"]
isOneToOne: false
      referencedRelation: "districts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_districts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_districts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_districts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"volunteer_languages": {
                  Row: {
                    "can_write": boolean,"created_at": string,"language_code": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "can_write"?: boolean,"created_at"?: string,"language_code": string,"user_id": string
                  }
                  Update: {
                    "can_write"?: boolean,"created_at"?: string,"language_code"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "volunteer_languages_language_code_fkey"
      columns: ["language_code"]
isOneToOne: false
      referencedRelation: "languages"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "volunteer_languages_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_languages_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_languages_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"volunteer_locations": {
                  Row: {
                    "created_at": string,"location_id": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"location_id": number,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"location_id"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "volunteer_locations_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "supported_locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_locations_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_locations_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_locations_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                },"volunteer_profiles": {
                  Row: {
                    "area": string | null,"available_any_day": boolean,"available_weekdays": (number)[],"bio": string | null,"can_help_anything": boolean,"created_at": string,"date_of_birth": string | null,"district_id": number | null,"emergency_contact_name": string | null,"emergency_contact_phone": string | null,"gender": string | null,"highest_education": string | null,"home_location_id": number | null,"joined_by_voice": boolean,"phone": string | null,"show_area_publicly": boolean,"show_photo_publicly": boolean,"state": string,"subjects": (string)[],"updated_at": string,"user_id": string,"verification_status": Database["public"]['Enums']["verification_status"],"verified_at": string | null,"verified_by": string | null,"whatsapp": string | null,"whatsapp_same_as_phone": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "area"?: string | null,"available_any_day"?: boolean,"available_weekdays"?: (number)[],"bio"?: string | null,"can_help_anything"?: boolean,"created_at"?: string,"date_of_birth"?: string | null,"district_id"?: number | null,"emergency_contact_name"?: string | null,"emergency_contact_phone"?: string | null,"gender"?: string | null,"highest_education"?: string | null,"home_location_id"?: number | null,"joined_by_voice"?: boolean,"phone"?: string | null,"show_area_publicly"?: boolean,"show_photo_publicly"?: boolean,"state"?: string,"subjects"?: (string)[],"updated_at"?: string,"user_id": string,"verification_status"?: Database["public"]['Enums']["verification_status"],"verified_at"?: string | null,"verified_by"?: string | null,"whatsapp"?: string | null,"whatsapp_same_as_phone"?: boolean
                  }
                  Update: {
                    "area"?: string | null,"available_any_day"?: boolean,"available_weekdays"?: (number)[],"bio"?: string | null,"can_help_anything"?: boolean,"created_at"?: string,"date_of_birth"?: string | null,"district_id"?: number | null,"emergency_contact_name"?: string | null,"emergency_contact_phone"?: string | null,"gender"?: string | null,"highest_education"?: string | null,"home_location_id"?: number | null,"joined_by_voice"?: boolean,"phone"?: string | null,"show_area_publicly"?: boolean,"show_photo_publicly"?: boolean,"state"?: string,"subjects"?: (string)[],"updated_at"?: string,"user_id"?: string,"verification_status"?: Database["public"]['Enums']["verification_status"],"verified_at"?: string | null,"verified_by"?: string | null,"whatsapp"?: string | null,"whatsapp_same_as_phone"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "volunteer_profiles_district_id_fkey"
      columns: ["district_id"]
isOneToOne: false
      referencedRelation: "districts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_profiles_home_location_id_fkey"
      columns: ["home_location_id"]
isOneToOne: false
      referencedRelation: "supported_locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "volunteer_profiles_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "member_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_profiles_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "volunteer_profiles_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "user_engagement_summary"
      referencedColumns: ["user_id"]
    }
                  ]
                }
          }
          Views: {
            "member_directory": {
                  Row: {
                    "avatar_path": string | null,"display_name": string | null,"id": string,"is_staff": boolean | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"request_date_fill": {
                  Row: {
                    "allocated": number | null,"external": number | null,"interested": number | null,"needed": number | null,"on_date": string,"request_date_id": string,"request_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "request_dates_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    }
                  ]
                },"tag_usage": {
                  Row: {
                    "color": string,"created_at": string,"description": string | null,"id": string,"name": string,"user_count": number | null
                  }
                  ComputedFields: never
                  Insert: {
                           "color"?: string | null,"created_at"?: string | null,"description"?: string | null,"id"?: string | null,"name"?: string | null,"user_count"?: never
                         }
                        Update: {
                           "color"?: string | null,"created_at"?: string | null,"description"?: string | null,"id"?: string | null,"name"?: string | null,"user_count"?: never
                         }
                        Relationships: [
                    
                  ]
                },"user_engagement_summary": {
                  Row: {
                    "allocations_accepted": number | null,"assignments_completed": number | null,"interests_total": number | null,"last_interest_at": string | null,"last_login_at": string | null,"last_meaningful_at": string | null,"last_seen_at": string | null,"login_count": number,"user_id": string,"withdrawals_total": number | null
                  }
                  ComputedFields: never
                  Insert: {
                           "allocations_accepted"?: never,"assignments_completed"?: never,"interests_total"?: never,"last_interest_at"?: never,"last_login_at"?: string | null,"last_meaningful_at"?: never,"last_seen_at"?: string | null,"login_count"?: number | null,"user_id"?: string | null,"withdrawals_total"?: never
                         }
                        Update: {
                           "allocations_accepted"?: never,"assignments_completed"?: never,"interests_total"?: never,"last_interest_at"?: never,"last_login_at"?: string | null,"last_meaningful_at"?: never,"last_seen_at"?: string | null,"login_count"?: number | null,"user_id"?: string | null,"withdrawals_total"?: never
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "admin_user_stats":
{ Args: Record<PropertyKey, never>; Returns: {
              "active": number,"archived": number,"disabled": number,"documents_pending": number,"pending": number,"recently_joined": number,"staff": number,"total": number,"volunteers": number
            }[]
                           },
"allocate_volunteer":
{ Args: { "p_backup"?: boolean,"p_date": string,"p_volunteer": string }; Returns: string
                           },
"analytics_overview":
{ Args: { "p_category"?: number,"p_district"?: number,"p_from"?: string,"p_to"?: string }; Returns: Json
                           },
"analytics_scope":
{ Args: Record<PropertyKey, never>; Returns: (number)[]
                           },
"approve_volunteer":
{ Args: { "p_note"?: string,"p_user": string }; Returns: undefined
                           },
"assign_role":
{ Args: { "p_district"?: number,"p_role_key": string,"p_user": string }; Returns: undefined
                           },
"audience_ids":
{ Args: { "p_filter": Json }; Returns: string[]
                           },
"can_edit_request":
{ Args: { "p_request": string }; Returns: boolean
                           },
"can_read_conversation":
{ Args: { "conv": string,"uid"?: string }; Returns: boolean
                           },
"cancel_allocation":
{ Args: { "p_allocation": string,"p_reason"?: string }; Returns: undefined
                           },
"cancel_external_assignment":
{ Args: { "p_id": string }; Returns: undefined
                           },
"confirm_completion":
{ Args: { "p_completed": boolean,"p_no_show"?: (string)[],"p_people_helped"?: number,"p_reason"?: string,"p_request": string }; Returns: undefined
                           },
"consume_ai_quota":
{ Args: { "p_kind": string }; Returns: boolean
                           },
"custom_access_token_hook":
{ Args: { "event": Json }; Returns: Json
                           },
"date_allocated_count":
{ Args: { "p_date": string }; Returns: number
                           },
"decide_withdrawal":
{ Args: { "p_approve": boolean,"p_note"?: string,"p_withdrawal": string }; Returns: undefined
                           },
"duplicate_request":
{ Args: { "p_request": string }; Returns: string
                           },
"edit_comment":
{ Args: { "p_body"?: string,"p_comment": string,"p_delete"?: boolean }; Returns: undefined
                           },
"enforce_rate_limit":
{ Args: { "p_bucket": string,"p_max": number,"p_window_seconds": number }; Returns: undefined
                           },
"engagement_snapshot":
{ Args: Record<PropertyKey, never>; Returns: {
              "account_status": Database["public"]['Enums']["account_status"],"allocations_accepted": number,"approved_at": string,"assignments_completed": number,"computed_level": Database["public"]['Enums']["engagement_level"],"created_at": string,"interests_total": number,"last_interest_at": string,"last_login_at": string,"last_meaningful_at": string,"last_seen_at": string,"login_count": number,"recent_helps": number,"sessions_30d": number,"user_id": string,"withdrawals_total": number
            }[]
                           },
"express_interest":
{ Args: { "p_date_ids": (string)[],"p_message"?: string,"p_request": string }; Returns: string
                           },
"find_similar_requests":
{ Args: { "p_category": number,"p_exclude"?: string,"p_first_date"?: string,"p_title": string }; Returns: {
              "first_date": string,"id": string,"similarity": number,"status": Database["public"]['Enums']["request_status"],"title": string
            }[]
                           },
"flag_user":
{ Args: { "p_message"?: string,"p_reason": string,"p_user": string }; Returns: string
                           },
"has_permission":
{ Args: { "perm": string,"uid"?: string }; Returns: boolean
                           },
"has_permission_in":
{ Args: { "district": number,"perm": string,"uid"?: string }; Returns: boolean
                           },
"is_active_member":
{ Args: { "uid"?: string }; Returns: boolean
                           },
"is_conversation_member":
{ Args: { "conv": string,"uid"?: string }; Returns: boolean
                           },
"is_request_participant":
{ Args: { "req": string,"uid"?: string }; Returns: boolean
                           },
"is_staff":
{ Args: { "uid"?: string }; Returns: boolean
                           },
"is_super_admin":
{ Args: { "uid"?: string }; Returns: boolean
                           },
"is_trusted_volunteer":
{ Args: { "uid": string }; Returns: boolean
                           },
"log_export":
{ Args: { "p_filters"?: Json,"p_kind": string,"p_rows": number }; Returns: undefined
                           },
"mark_conversation_read":
{ Args: { "p_conversation": string }; Returns: undefined
                           },
"mark_notifications_read":
{ Args: { "p_ids"?: (string)[] }; Returns: undefined
                           },
"mark_offers_seen":
{ Args: { "p_request": string }; Returns: number
                           },
"mask_contacts":
{ Args: { "p": string }; Returns: string
                           },
"my_assignment_contact":
{ Args: { "p_allocation": string }; Returns: {
              "contact_name": string,"contact_phone": string
            }[]
                           },
"my_conversations":
{ Args: { "p_support_inbox"?: boolean }; Returns: {
              "id": string,"kind": Database["public"]['Enums']["conversation_kind"],"last_message": string,"last_message_at": string,"other_name": string,"title": string,"unread": number
            }[]
                           },
"my_matching_requests":
{ Args: { "p_limit"?: number }; Returns: {
              "category_id": number,"city": string,"district_id": number,"first_date": string,"id": string,"match_place": boolean,"match_skill": boolean,"open_spots": number,"slug": string,"title": string,"urgency": Database["public"]['Enums']["urgency_level"]
            }[]
                           },
"my_permissions":
{ Args: Record<PropertyKey, never>; Returns: {
              "permission_key": string,"scope_district_id": number
            }[]
                           },
"new_offer_counts":
{ Args: Record<PropertyKey, never>; Returns: {
              "offers": number,"request_id": string
            }[]
                           },
"notify_matching_volunteers":
{ Args: { "p_dry_run"?: boolean,"p_request": string }; Returns: Json
                           },
"notify_user":
{ Args: { "p_body": string,"p_dedupe": string,"p_link": string,"p_request": string,"p_title": string,"p_type": string,"p_user": string }; Returns: undefined
                           },
"post_comment":
{ Args: { "p_body": string,"p_mentions"?: (string)[],"p_parent"?: string,"p_request": string }; Returns: string
                           },
"preview_audience":
{ Args: { "p_filter": Json }; Returns: {
              "sample": (string)[],"total": number
            }[]
                           },
"public_impact_stats":
{ Args: Record<PropertyKey, never>; Returns: {
              "districts": number,"duties_completed": number,"volunteers": number
            }[]
                           },
"queue_assignment_reminders":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"raise_alert":
{ Args: { "p_body": string,"p_dedupe": string,"p_district": number,"p_kind": string,"p_request": string,"p_severity": Database["public"]['Enums']["alert_severity"],"p_title": string,"p_user": string }; Returns: undefined
                           },
"record_external_assignment":
{ Args: { "p_date": string,"p_name": string,"p_notes"?: string,"p_phone"?: string }; Returns: string
                           },
"refresh_engagement_levels":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"refresh_interest_outcomes":
{ Args: { "p_request": string }; Returns: undefined
                           },
"remove_role":
{ Args: { "p_district"?: number,"p_role_key": string,"p_user": string }; Returns: undefined
                           },
"request_open_spots":
{ Args: { "p_request": string }; Returns: number
                           },
"request_publish_problems":
{ Args: { "p_request": string }; Returns: (string)[]
                           },
"request_withdrawal":
{ Args: { "p_allocation": string,"p_reason"?: string }; Returns: undefined
                           },
"respond_allocation":
{ Args: { "p_accept": boolean,"p_allocation": string,"p_reason"?: string }; Returns: undefined
                           },
"review_document":
{ Args: { "p_decision": Database["public"]['Enums']["verification_status"],"p_document": string,"p_note"?: string }; Returns: undefined
                           },
"review_flag":
{ Args: { "p_flag": string,"p_note"?: string,"p_status": Database["public"]['Enums']["flag_status"] }; Returns: undefined
                           },
"run_lifecycle":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"save_my_volunteer_profile":
{ Args: { "p": Json,"p_complete"?: boolean }; Returns: undefined
                           },
"save_request":
{ Args: { "p": Json }; Returns: string
                           },
"search_public_requests":
{ Args: { "p_category_ids"?: (number)[],"p_district_ids"?: (number)[],"p_from"?: string,"p_language"?: string,"p_limit"?: number,"p_offset"?: number,"p_query"?: string,"p_to"?: string,"p_urgent_only"?: boolean }; Returns: {
              "category_en": string,"category_key": string,"category_ta": string,"city": string,"date_count": number,"district_en": string,"district_ta": string,"first_date": string,"id": string,"last_date": string,"place_name": string,"service_mode": string,"slug": string,"spots_open": number,"title": string,"total_count": number,"urgency": Database["public"]['Enums']["urgency_level"],"volunteers_needed": number
            }[]
                           },
"search_users":
{ Args: { "p_category_ids"?: (number)[],"p_district_ids"?: (number)[],"p_engagement"?: (Database["public"]['Enums']["engagement_level"])[],"p_languages"?: (string)[],"p_limit"?: number,"p_offset"?: number,"p_query"?: string,"p_role_keys"?: (string)[],"p_sort"?: string,"p_staff_only"?: boolean,"p_statuses"?: (Database["public"]['Enums']["account_status"])[],"p_tag_ids"?: (string)[],"p_tag_mode"?: string,"p_verification"?: (Database["public"]['Enums']["verification_status"])[] }; Returns: {
              "account_status": Database["public"]['Enums']["account_status"],"area": string,"created_at": string,"district_en": string,"district_ta": string,"email": string,"engagement_level": Database["public"]['Enums']["engagement_level"],"full_name": string,"id": string,"is_staff": boolean,"last_seen_at": string,"onboarding_done": boolean,"phone": string,"roles": (string)[],"tags": Json,"total_count": number,"verification_status": Database["public"]['Enums']["verification_status"]
            }[]
                           },
"send_announcement":
{ Args: { "p_body": string,"p_channels": (Database["public"]['Enums']["notification_channel"])[],"p_filter": Json,"p_idempotency_key": string,"p_request"?: string,"p_title": string }; Returns: Json
                           },
"send_message":
{ Args: { "p_body": string,"p_conversation": string }; Returns: string
                           },
"set_account_status":
{ Args: { "p_reason"?: string,"p_status": Database["public"]['Enums']["account_status"],"p_user": string }; Returns: undefined
                           },
"set_request_status":
{ Args: { "p_action": string,"p_note"?: string,"p_request": string }; Returns: Json
                           },
"set_role_permissions":
{ Args: { "p_keys": (string)[],"p_role": string }; Returns: undefined
                           },
"setting_int":
{ Args: { "p_default": number,"p_key": string }; Returns: number
                           },
"start_conversation":
{ Args: { "p_title"?: string,"p_with"?: string }; Returns: string
                           },
"suggest_volunteers":
{ Args: { "p_date": string,"p_limit"?: number }; Returns: {
              "already_allocated": boolean,"area": string,"category_match": boolean,"completed_count": number,"day_match": boolean,"district_en": string,"full_name": string,"gender": string,"interest_message": string,"interested": boolean,"language_match": boolean,"location_match": boolean,"no_show_count": number,"score": number,"user_id": string,"verified": boolean,"withdrawal_count": number
            }[]
                           },
"today_ist":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"touch_session":
{ Args: { "p_auth_session": string,"p_is_login"?: boolean,"p_is_pwa"?: boolean,"p_user_agent"?: string }; Returns: undefined
                           },
"volunteer_engagement_report":
{ Args: { "p_categories"?: (number)[],"p_districts"?: (number)[],"p_languages"?: (string)[],"p_levels"?: (Database["public"]['Enums']["engagement_level"])[],"p_limit"?: number,"p_offset"?: number,"p_search"?: string,"p_segment"?: string,"p_sort"?: string,"p_tag_mode"?: string,"p_tags"?: (string)[] }; Returns: {
              "account_status": Database["public"]['Enums']["account_status"],"allocations_accepted": number,"approved_at": string,"assignments_completed": number,"district_id": number,"email": string,"engagement_level": Database["public"]['Enums']["engagement_level"],"full_name": string,"interests_total": number,"last_interest_at": string,"last_login_at": string,"last_meaningful_at": string,"last_seen_at": string,"login_count": number,"sessions_30d": number,"total_count": number,"user_id": string,"withdrawals_total": number
            }[]
                           },
"withdraw_interest":
{ Args: { "p_reason"?: string,"p_request": string }; Returns: undefined
                           },
"write_audit":
{ Args: { "p_action": string,"p_after"?: Json,"p_before"?: Json,"p_entity_id": string,"p_entity_type": string,"p_summary": string }; Returns: undefined
                           }
          }
          Enums: {
            "account_status": "pending"|"active"|"disabled"|"archived","alert_severity": "info"|"warning"|"urgent","allocation_status": "proposed"|"accepted"|"declined"|"withdrawal_requested"|"withdrawn"|"cancelled_by_admin"|"completed"|"no_show","conversation_kind": "direct"|"request"|"support","delivery_status": "queued"|"accepted"|"delivered"|"opened"|"bounced"|"failed"|"complained"|"skipped","document_kind": "address_proof"|"id_proof"|"request_attachment"|"other","engagement_level": "new"|"active"|"engaged"|"low_engagement"|"inactive"|"archived","flag_status": "open"|"under_review"|"cleared"|"confirmed","interest_status": "interested"|"withdrawn"|"allocated"|"not_selected","notification_channel": "in_app"|"email"|"push","request_date_status": "scheduled"|"cancelled"|"completed"|"not_completed","request_status": "draft"|"published"|"awaiting_completion"|"completed"|"not_completed"|"cancelled"|"archived","urgency_level": "normal"|"high"|"urgent","verification_status": "unverified"|"pending"|"verified"|"rejected_document"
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
            "account_status": ["pending", "active", "disabled", "archived"],"alert_severity": ["info", "warning", "urgent"],"allocation_status": ["proposed", "accepted", "declined", "withdrawal_requested", "withdrawn", "cancelled_by_admin", "completed", "no_show"],"conversation_kind": ["direct", "request", "support"],"delivery_status": ["queued", "accepted", "delivered", "opened", "bounced", "failed", "complained", "skipped"],"document_kind": ["address_proof", "id_proof", "request_attachment", "other"],"engagement_level": ["new", "active", "engaged", "low_engagement", "inactive", "archived"],"flag_status": ["open", "under_review", "cleared", "confirmed"],"interest_status": ["interested", "withdrawn", "allocated", "not_selected"],"notification_channel": ["in_app", "email", "push"],"request_date_status": ["scheduled", "cancelled", "completed", "not_completed"],"request_status": ["draft", "published", "awaiting_completion", "completed", "not_completed", "cancelled", "archived"],"urgency_level": ["normal", "high", "urgent"],"verification_status": ["unverified", "pending", "verified", "rejected_document"]
          }
        }
} as const
