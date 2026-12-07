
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
            "attachments": {
                  Row: {
                    "byte_size": number,"created_at": string,"entity_id": string,"entity_type": string,"group_id": string,"height": number | null,"id": string,"mime_type": string,"owner_id": string | null,"storage_path": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "byte_size": number,"created_at"?: string,"entity_id": string,"entity_type": string,"group_id": string,"height"?: number | null,"id"?: string,"mime_type": string,"owner_id"?: string | null,"storage_path": string,"width"?: number | null
                  }
                  Update: {
                    "byte_size"?: number,"created_at"?: string,"entity_id"?: string,"entity_type"?: string,"group_id"?: string,"height"?: number | null,"id"?: string,"mime_type"?: string,"owner_id"?: string | null,"storage_path"?: string,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachments_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_events": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"group_id": string | null,"id": number,"metadata": NonNullable<Json>,"target_id": string | null,"target_type": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"group_id"?: string | null,"id"?: never,"metadata"?: NonNullable<Json>,"target_id"?: string | null,"target_type"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"group_id"?: string | null,"id"?: never,"metadata"?: NonNullable<Json>,"target_id"?: string | null,"target_type"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_events_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"blocked_users": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id": string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"created_by": string | null,"emoji": string | null,"group_id": string | null,"id": string,"is_taste_of_home": boolean,"kind": Database["public"]['Enums']["category_kind"],"name": string,"name_te": string | null,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"emoji"?: string | null,"group_id"?: string | null,"id"?: string,"is_taste_of_home"?: boolean,"kind": Database["public"]['Enums']["category_kind"],"name": string,"name_te"?: string | null,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"emoji"?: string | null,"group_id"?: string | null,"id"?: string,"is_taste_of_home"?: boolean,"kind"?: Database["public"]['Enums']["category_kind"],"name"?: string,"name_te"?: string | null,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"cities": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"lat": number | null,"lng": number | null,"name": string,"name_normalized": string | null,"region_id": string,"timezone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"name": string,"name_normalized"?: never,"region_id": string,"timezone"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"name"?: string,"name_normalized"?: never,"region_id"?: string,"timezone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cities_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    }
                  ]
                },"collection_items": {
                  Row: {
                    "added_by": string | null,"collection_id": string,"created_at": string,"dish_id": string | null,"group_restaurant_id": string | null,"id": string,"note": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "added_by"?: string | null,"collection_id": string,"created_at"?: string,"dish_id"?: string | null,"group_restaurant_id"?: string | null,"id"?: string,"note"?: string | null
                  }
                  Update: {
                    "added_by"?: string | null,"collection_id"?: string,"created_at"?: string,"dish_id"?: string | null,"group_restaurant_id"?: string | null,"id"?: string,"note"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "collection_items_collection_id_fkey"
      columns: ["collection_id"]
isOneToOne: false
      referencedRelation: "collections"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "collection_items_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "dish_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "collection_items_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "dish_stats"
      referencedColumns: ["dish_id"]
    },{
      foreignKeyName: "collection_items_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "dishes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "collection_items_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurant_stats"
      referencedColumns: ["group_restaurant_id"]
    },{
      foreignKeyName: "collection_items_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "collection_items_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurant_cards"
      referencedColumns: ["id"]
    }
                  ]
                },"collections": {
                  Row: {
                    "cover_path": string | null,"created_at": string,"description": string | null,"emoji": string | null,"group_id": string,"id": string,"is_collaborative": boolean,"name": string,"owner_id": string | null,"system_key": string | null,"updated_at": string,"visibility": Database["public"]['Enums']["collection_visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "cover_path"?: string | null,"created_at"?: string,"description"?: string | null,"emoji"?: string | null,"group_id": string,"id"?: string,"is_collaborative"?: boolean,"name": string,"owner_id"?: string | null,"system_key"?: string | null,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["collection_visibility"]
                  }
                  Update: {
                    "cover_path"?: string | null,"created_at"?: string,"description"?: string | null,"emoji"?: string | null,"group_id"?: string,"id"?: string,"is_collaborative"?: boolean,"name"?: string,"owner_id"?: string | null,"system_key"?: string | null,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["collection_visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "collections_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"conversation_members": {
                  Row: {
                    "conversation_id": string,"last_read_at": string,"muted_until": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "conversation_id": string,"last_read_at"?: string,"muted_until"?: string | null,"user_id": string
                  }
                  Update: {
                    "conversation_id"?: string,"last_read_at"?: string,"muted_until"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversation_members_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "created_at": string,"group_id": string,"id": string,"title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"group_id": string,"id"?: string,"title"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"group_id"?: string,"id"?: string,"title"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_group_id_fkey"
      columns: ["group_id"]
isOneToOne: true
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"countries": {
                  Row: {
                    "code": string,"currency": string,"distance_unit": string,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"currency": string,"distance_unit"?: string,"name": string,"sort_order"?: number
                  }
                  Update: {
                    "code"?: string,"currency"?: string,"distance_unit"?: string,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"device_tokens": {
                  Row: {
                    "created_at": string,"id": string,"last_seen_at": string,"platform": string,"token": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"last_seen_at"?: string,"platform": string,"token": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"last_seen_at"?: string,"platform"?: string,"token"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"dish_categories": {
                  Row: {
                    "category_id": string,"dish_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"dish_id": string
                  }
                  Update: {
                    "category_id"?: string,"dish_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "dish_categories_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dish_categories_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "dish_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dish_categories_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "dish_stats"
      referencedColumns: ["dish_id"]
    },{
      foreignKeyName: "dish_categories_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "dishes"
      referencedColumns: ["id"]
    }
                  ]
                },"dish_reviews": {
                  Row: {
                    "authenticity": number | null,"body": string | null,"created_at": string,"dish_id": string,"edited_at": string | null,"group_id": string,"id": string,"last_ordered_on": string | null,"portion": number | null,"spice_feel": Database["public"]['Enums']["spice_feel"] | null,"taste": number,"updated_at": string,"user_id": string,"value": number | null,"would_order_again": boolean | null
                  }
                  ComputedFields: never
                  Insert: {
                    "authenticity"?: number | null,"body"?: string | null,"created_at"?: string,"dish_id": string,"edited_at"?: string | null,"group_id": string,"id"?: string,"last_ordered_on"?: string | null,"portion"?: number | null,"spice_feel"?: Database["public"]['Enums']["spice_feel"] | null,"taste": number,"updated_at"?: string,"user_id": string,"value"?: number | null,"would_order_again"?: boolean | null
                  }
                  Update: {
                    "authenticity"?: number | null,"body"?: string | null,"created_at"?: string,"dish_id"?: string,"edited_at"?: string | null,"group_id"?: string,"id"?: string,"last_ordered_on"?: string | null,"portion"?: number | null,"spice_feel"?: Database["public"]['Enums']["spice_feel"] | null,"taste"?: number,"updated_at"?: string,"user_id"?: string,"value"?: number | null,"would_order_again"?: boolean | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "dish_reviews_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "dish_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dish_reviews_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "dish_stats"
      referencedColumns: ["dish_id"]
    },{
      foreignKeyName: "dish_reviews_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "dishes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dish_reviews_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"dishes": {
                  Row: {
                    "added_by": string | null,"category_id": string | null,"created_at": string,"currency": string,"group_id": string,"group_restaurant_id": string,"id": string,"is_must_try": boolean,"name": string,"name_normalized": string | null,"notes": string | null,"photo_path": string | null,"portion": string | null,"price_cents": number | null,"recommended_by": string | null,"recommended_mods": string | null,"reminds_of_home": boolean,"spice_level": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_by"?: string | null,"category_id"?: string | null,"created_at"?: string,"currency"?: string,"group_id": string,"group_restaurant_id": string,"id"?: string,"is_must_try"?: boolean,"name": string,"name_normalized"?: never,"notes"?: string | null,"photo_path"?: string | null,"portion"?: string | null,"price_cents"?: number | null,"recommended_by"?: string | null,"recommended_mods"?: string | null,"reminds_of_home"?: boolean,"spice_level"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "added_by"?: string | null,"category_id"?: string | null,"created_at"?: string,"currency"?: string,"group_id"?: string,"group_restaurant_id"?: string,"id"?: string,"is_must_try"?: boolean,"name"?: string,"name_normalized"?: never,"notes"?: string | null,"photo_path"?: string | null,"portion"?: string | null,"price_cents"?: number | null,"recommended_by"?: string | null,"recommended_mods"?: string | null,"reminds_of_home"?: boolean,"spice_level"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "dishes_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dishes_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dishes_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurant_stats"
      referencedColumns: ["group_restaurant_id"]
    },{
      foreignKeyName: "dishes_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dishes_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurant_cards"
      referencedColumns: ["id"]
    }
                  ]
                },"group_invitations": {
                  Row: {
                    "code_hash": string,"code_hint": string,"created_at": string,"created_by": string | null,"expires_at": string,"group_id": string,"id": string,"max_uses": number,"requires_approval": boolean,"revoked_at": string | null,"use_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code_hash": string,"code_hint": string,"created_at"?: string,"created_by"?: string | null,"expires_at": string,"group_id": string,"id"?: string,"max_uses"?: number,"requires_approval"?: boolean,"revoked_at"?: string | null,"use_count"?: number
                  }
                  Update: {
                    "code_hash"?: string,"code_hint"?: string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"group_id"?: string,"id"?: string,"max_uses"?: number,"requires_approval"?: boolean,"revoked_at"?: string | null,"use_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_invitations_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"group_join_requests": {
                  Row: {
                    "created_at": string,"decided_at": string | null,"decided_by": string | null,"group_id": string,"id": string,"invitation_id": string | null,"status": Database["public"]['Enums']["join_request_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"group_id": string,"id"?: string,"invitation_id"?: string | null,"status"?: Database["public"]['Enums']["join_request_status"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"group_id"?: string,"id"?: string,"invitation_id"?: string | null,"status"?: Database["public"]['Enums']["join_request_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_join_requests_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_join_requests_invitation_id_fkey"
      columns: ["invitation_id"]
isOneToOne: false
      referencedRelation: "group_invitations"
      referencedColumns: ["id"]
    }
                  ]
                },"group_members": {
                  Row: {
                    "group_id": string,"joined_at": string,"role": Database["public"]['Enums']["group_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"joined_at"?: string,"role"?: Database["public"]['Enums']["group_role"],"user_id": string
                  }
                  Update: {
                    "group_id"?: string,"joined_at"?: string,"role"?: Database["public"]['Enums']["group_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_members_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"group_restaurants": {
                  Row: {
                    "added_by": string | null,"cover_path": string | null,"created_at": string,"first_visited_on": string | null,"group_id": string,"id": string,"notes": string | null,"opening_hours": string | null,"price_level": number | null,"restaurant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_by"?: string | null,"cover_path"?: string | null,"created_at"?: string,"first_visited_on"?: string | null,"group_id": string,"id"?: string,"notes"?: string | null,"opening_hours"?: string | null,"price_level"?: number | null,"restaurant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "added_by"?: string | null,"cover_path"?: string | null,"created_at"?: string,"first_visited_on"?: string | null,"group_id"?: string,"id"?: string,"notes"?: string | null,"opening_hours"?: string | null,"price_level"?: number | null,"restaurant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_restaurants_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_restaurants_restaurant_id_fkey"
      columns: ["restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurants"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "avatar_path": string | null,"created_at": string,"created_by": string | null,"description": string | null,"id": string,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "avatar_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"message_reactions": {
                  Row: {
                    "created_at": string,"emoji": string,"group_id": string,"message_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"emoji": string,"group_id": string,"message_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"emoji"?: string,"group_id"?: string,"message_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "message_reactions_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "message_reactions_message_id_fkey"
      columns: ["message_id"]
isOneToOne: false
      referencedRelation: "messages"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "attachment_path": string | null,"body": string | null,"client_id": string,"conversation_id": string,"created_at": string,"deleted_at": string | null,"edited_at": string | null,"group_id": string,"id": string,"kind": Database["public"]['Enums']["message_kind"],"mentions": (string)[],"pinned_at": string | null,"pinned_by": string | null,"ref_dish_id": string | null,"ref_group_restaurant_id": string | null,"ref_poll_id": string | null,"reply_to_id": string | null,"sender_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attachment_path"?: string | null,"body"?: string | null,"client_id": string,"conversation_id": string,"created_at"?: string,"deleted_at"?: string | null,"edited_at"?: string | null,"group_id": string,"id"?: string,"kind"?: Database["public"]['Enums']["message_kind"],"mentions"?: (string)[],"pinned_at"?: string | null,"pinned_by"?: string | null,"ref_dish_id"?: string | null,"ref_group_restaurant_id"?: string | null,"ref_poll_id"?: string | null,"reply_to_id"?: string | null,"sender_id"?: string | null
                  }
                  Update: {
                    "attachment_path"?: string | null,"body"?: string | null,"client_id"?: string,"conversation_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"edited_at"?: string | null,"group_id"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["message_kind"],"mentions"?: (string)[],"pinned_at"?: string | null,"pinned_by"?: string | null,"ref_dish_id"?: string | null,"ref_group_restaurant_id"?: string | null,"ref_poll_id"?: string | null,"reply_to_id"?: string | null,"sender_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_ref_dish_id_fkey"
      columns: ["ref_dish_id"]
isOneToOne: false
      referencedRelation: "dish_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_ref_dish_id_fkey"
      columns: ["ref_dish_id"]
isOneToOne: false
      referencedRelation: "dish_stats"
      referencedColumns: ["dish_id"]
    },{
      foreignKeyName: "messages_ref_dish_id_fkey"
      columns: ["ref_dish_id"]
isOneToOne: false
      referencedRelation: "dishes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_ref_group_restaurant_id_fkey"
      columns: ["ref_group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurant_stats"
      referencedColumns: ["group_restaurant_id"]
    },{
      foreignKeyName: "messages_ref_group_restaurant_id_fkey"
      columns: ["ref_group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_ref_group_restaurant_id_fkey"
      columns: ["ref_group_restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurant_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_reply_to_id_fkey"
      columns: ["reply_to_id"]
isOneToOne: false
      referencedRelation: "messages"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"dedupe_key": string | null,"group_id": string | null,"id": string,"payload": NonNullable<Json>,"read_at": string | null,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"dedupe_key"?: string | null,"group_id"?: string | null,"id"?: string,"payload"?: NonNullable<Json>,"read_at"?: string | null,"type": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"dedupe_key"?: string | null,"group_id"?: string | null,"id"?: string,"payload"?: NonNullable<Json>,"read_at"?: string | null,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"poll_options": {
                  Row: {
                    "group_restaurant_id": string | null,"id": string,"label": string,"poll_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "group_restaurant_id"?: string | null,"id"?: string,"label": string,"poll_id": string,"sort_order"?: number
                  }
                  Update: {
                    "group_restaurant_id"?: string | null,"id"?: string,"label"?: string,"poll_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "poll_options_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurant_stats"
      referencedColumns: ["group_restaurant_id"]
    },{
      foreignKeyName: "poll_options_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "poll_options_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurant_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "poll_options_poll_id_fkey"
      columns: ["poll_id"]
isOneToOne: false
      referencedRelation: "polls"
      referencedColumns: ["id"]
    }
                  ]
                },"poll_votes": {
                  Row: {
                    "created_at": string,"option_id": string,"poll_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"option_id": string,"poll_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"option_id"?: string,"poll_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "poll_votes_option_id_fkey"
      columns: ["option_id"]
isOneToOne: false
      referencedRelation: "poll_options"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "poll_votes_option_id_fkey"
      columns: ["option_id"]
isOneToOne: false
      referencedRelation: "poll_results"
      referencedColumns: ["option_id"]
    },{
      foreignKeyName: "poll_votes_poll_id_fkey"
      columns: ["poll_id"]
isOneToOne: false
      referencedRelation: "polls"
      referencedColumns: ["id"]
    }
                  ]
                },"polls": {
                  Row: {
                    "allow_multiple": boolean,"city_id": string | null,"closed_at": string | null,"closes_at": string | null,"created_at": string,"created_by": string | null,"group_id": string,"id": string,"scheduled_for": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allow_multiple"?: boolean,"city_id"?: string | null,"closed_at"?: string | null,"closes_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"group_id": string,"id"?: string,"scheduled_for"?: string | null,"title": string
                  }
                  Update: {
                    "allow_multiple"?: boolean,"city_id"?: string | null,"closed_at"?: string | null,"closes_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"group_id"?: string,"id"?: string,"scheduled_for"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "polls_city_id_fkey"
      columns: ["city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "polls_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "accent_color": string,"avatar_path": string | null,"avatar_preset": string | null,"bio": string | null,"birthday": string | null,"cover_path": string | null,"created_at": string,"current_city_id": string | null,"diet_preference": Database["public"]['Enums']["diet_preference"],"display_name": string,"favorite_cuisines": (string)[],"favorite_dishes": (string)[],"favorite_emoji": string | null,"food_title": string | null,"hometown": string | null,"id": string,"notification_settings": NonNullable<Json>,"preferences": NonNullable<Json>,"spice_tolerance": number | null,"stats_visibility": NonNullable<Json>,"updated_at": string,"username": string | null,"visibility": Database["public"]['Enums']["profile_visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "accent_color"?: string,"avatar_path"?: string | null,"avatar_preset"?: string | null,"bio"?: string | null,"birthday"?: string | null,"cover_path"?: string | null,"created_at"?: string,"current_city_id"?: string | null,"diet_preference"?: Database["public"]['Enums']["diet_preference"],"display_name"?: string,"favorite_cuisines"?: (string)[],"favorite_dishes"?: (string)[],"favorite_emoji"?: string | null,"food_title"?: string | null,"hometown"?: string | null,"id": string,"notification_settings"?: NonNullable<Json>,"preferences"?: NonNullable<Json>,"spice_tolerance"?: number | null,"stats_visibility"?: NonNullable<Json>,"updated_at"?: string,"username"?: string | null,"visibility"?: Database["public"]['Enums']["profile_visibility"]
                  }
                  Update: {
                    "accent_color"?: string,"avatar_path"?: string | null,"avatar_preset"?: string | null,"bio"?: string | null,"birthday"?: string | null,"cover_path"?: string | null,"created_at"?: string,"current_city_id"?: string | null,"diet_preference"?: Database["public"]['Enums']["diet_preference"],"display_name"?: string,"favorite_cuisines"?: (string)[],"favorite_dishes"?: (string)[],"favorite_emoji"?: string | null,"food_title"?: string | null,"hometown"?: string | null,"id"?: string,"notification_settings"?: NonNullable<Json>,"preferences"?: NonNullable<Json>,"spice_tolerance"?: number | null,"stats_visibility"?: NonNullable<Json>,"updated_at"?: string,"username"?: string | null,"visibility"?: Database["public"]['Enums']["profile_visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_current_city_id_fkey"
      columns: ["current_city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    }
                  ]
                },"reactions": {
                  Row: {
                    "created_at": string,"group_id": string,"kind": Database["public"]['Enums']["food_reaction"],"target_id": string,"target_type": Database["public"]['Enums']["reaction_target"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"group_id": string,"kind": Database["public"]['Enums']["food_reaction"],"target_id": string,"target_type": Database["public"]['Enums']["reaction_target"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"group_id"?: string,"kind"?: Database["public"]['Enums']["food_reaction"],"target_id"?: string,"target_type"?: Database["public"]['Enums']["reaction_target"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reactions_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"regions": {
                  Row: {
                    "code": string,"country_code": string,"id": string,"kind": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"country_code": string,"id"?: string,"kind"?: string,"name": string
                  }
                  Update: {
                    "code"?: string,"country_code"?: string,"id"?: string,"kind"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "regions_country_code_fkey"
      columns: ["country_code"]
isOneToOne: false
      referencedRelation: "countries"
      referencedColumns: ["code"]
    }
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"details": string | null,"group_id": string,"id": string,"reason": Database["public"]['Enums']["report_reason"],"reporter_id": string | null,"resolved_at": string | null,"resolved_by": string | null,"status": Database["public"]['Enums']["report_status"],"target_id": string,"target_type": Database["public"]['Enums']["report_target"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"group_id": string,"id"?: string,"reason": Database["public"]['Enums']["report_reason"],"reporter_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"target_id": string,"target_type": Database["public"]['Enums']["report_target"]
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"group_id"?: string,"id"?: string,"reason"?: Database["public"]['Enums']["report_reason"],"reporter_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"target_id"?: string,"target_type"?: Database["public"]['Enums']["report_target"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"restaurant_categories": {
                  Row: {
                    "category_id": string,"group_restaurant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"group_restaurant_id": string
                  }
                  Update: {
                    "category_id"?: string,"group_restaurant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "restaurant_categories_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "restaurant_categories_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurant_stats"
      referencedColumns: ["group_restaurant_id"]
    },{
      foreignKeyName: "restaurant_categories_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "restaurant_categories_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurant_cards"
      referencedColumns: ["id"]
    }
                  ]
                },"restaurant_reviews": {
                  Row: {
                    "ambience": number | null,"body": string | null,"cleanliness": number | null,"created_at": string,"edited_at": string | null,"food": number | null,"group_id": string,"group_restaurant_id": string,"id": string,"overall": number,"service": number | null,"updated_at": string,"user_id": string,"value": number | null,"visited_on": string | null,"would_visit_again": boolean | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ambience"?: number | null,"body"?: string | null,"cleanliness"?: number | null,"created_at"?: string,"edited_at"?: string | null,"food"?: number | null,"group_id": string,"group_restaurant_id": string,"id"?: string,"overall": number,"service"?: number | null,"updated_at"?: string,"user_id": string,"value"?: number | null,"visited_on"?: string | null,"would_visit_again"?: boolean | null
                  }
                  Update: {
                    "ambience"?: number | null,"body"?: string | null,"cleanliness"?: number | null,"created_at"?: string,"edited_at"?: string | null,"food"?: number | null,"group_id"?: string,"group_restaurant_id"?: string,"id"?: string,"overall"?: number,"service"?: number | null,"updated_at"?: string,"user_id"?: string,"value"?: number | null,"visited_on"?: string | null,"would_visit_again"?: boolean | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "restaurant_reviews_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "restaurant_reviews_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurant_stats"
      referencedColumns: ["group_restaurant_id"]
    },{
      foreignKeyName: "restaurant_reviews_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "restaurant_reviews_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurant_cards"
      referencedColumns: ["id"]
    }
                  ]
                },"restaurants": {
                  Row: {
                    "address_line": string | null,"branch_name": string | null,"city_id": string,"country_code": string,"created_at": string,"created_by": string | null,"id": string,"lat": number | null,"lng": number | null,"maps_url": string | null,"name": string,"name_normalized": string | null,"neighborhood": string | null,"phone": string | null,"postal_code": string | null,"provider": string | null,"provider_place_id": string | null,"region_id": string | null,"updated_at": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address_line"?: string | null,"branch_name"?: string | null,"city_id": string,"country_code": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"maps_url"?: string | null,"name": string,"name_normalized"?: never,"neighborhood"?: string | null,"phone"?: string | null,"postal_code"?: string | null,"provider"?: string | null,"provider_place_id"?: string | null,"region_id"?: string | null,"updated_at"?: string,"website"?: string | null
                  }
                  Update: {
                    "address_line"?: string | null,"branch_name"?: string | null,"city_id"?: string,"country_code"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"maps_url"?: string | null,"name"?: string,"name_normalized"?: never,"neighborhood"?: string | null,"phone"?: string | null,"postal_code"?: string | null,"provider"?: string | null,"provider_place_id"?: string | null,"region_id"?: string | null,"updated_at"?: string,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "restaurants_city_id_fkey"
      columns: ["city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "restaurants_country_code_fkey"
      columns: ["country_code"]
isOneToOne: false
      referencedRelation: "countries"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "restaurants_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    }
                  ]
                },"review_comments": {
                  Row: {
                    "body": string,"created_at": string,"edited_at": string | null,"group_id": string,"id": string,"parent_id": string | null,"review_id": string,"review_kind": Database["public"]['Enums']["review_kind"],"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"edited_at"?: string | null,"group_id": string,"id"?: string,"parent_id"?: string | null,"review_id": string,"review_kind": Database["public"]['Enums']["review_kind"],"user_id"?: string | null
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"edited_at"?: string | null,"group_id"?: string,"id"?: string,"parent_id"?: string | null,"review_id"?: string,"review_kind"?: Database["public"]['Enums']["review_kind"],"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_comments_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_comments_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "review_comments"
      referencedColumns: ["id"]
    }
                  ]
                },"search_synonyms": {
                  Row: {
                    "canonical": string,"term": string
                  }
                  ComputedFields: never
                  Insert: {
                    "canonical": string,"term": string
                  }
                  Update: {
                    "canonical"?: string,"term"?: string
                  }
                  Relationships: [
                    
                  ]
                },"visits": {
                  Row: {
                    "created_at": string,"group_id": string,"group_restaurant_id": string,"id": string,"notes": string | null,"user_id": string,"visited_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"group_id": string,"group_restaurant_id": string,"id"?: string,"notes"?: string | null,"user_id": string,"visited_on"?: string
                  }
                  Update: {
                    "created_at"?: string,"group_id"?: string,"group_restaurant_id"?: string,"id"?: string,"notes"?: string | null,"user_id"?: string,"visited_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visits_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visits_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurant_stats"
      referencedColumns: ["group_restaurant_id"]
    },{
      foreignKeyName: "visits_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visits_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurant_cards"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "dish_cards": {
                  Row: {
                    "added_by": string | null,"avg_authenticity": number | null,"avg_portion": number | null,"avg_taste": number | null,"avg_value": number | null,"branch_name": string | null,"category_id": string | null,"city_id": string,"city_name": string,"created_at": string,"currency": string,"group_id": string,"group_restaurant_id": string,"id": string,"is_must_try": boolean,"name": string,"name_normalized": string | null,"notes": string | null,"photo_path": string | null,"portion": string | null,"price_cents": number | null,"recommended_by": string | null,"recommended_mods": string | null,"region_code": string | null,"reminds_of_home": boolean,"restaurant_name": string,"review_count": number | null,"spice_level": number | null,"updated_at": string,"would_not_order_again_count": number | null,"would_order_again_count": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "dishes_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dishes_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dishes_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurant_stats"
      referencedColumns: ["group_restaurant_id"]
    },{
      foreignKeyName: "dishes_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dishes_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurant_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "restaurants_city_id_fkey"
      columns: ["city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    }
                  ]
                },"dish_stats": {
                  Row: {
                    "avg_authenticity": number | null,"avg_portion": number | null,"avg_taste": number | null,"avg_value": number | null,"dish_id": string,"group_id": string,"group_restaurant_id": string,"review_count": number | null,"would_not_order_again_count": number | null,"would_order_again_count": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "dishes_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dishes_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurant_stats"
      referencedColumns: ["group_restaurant_id"]
    },{
      foreignKeyName: "dishes_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dishes_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurant_cards"
      referencedColumns: ["id"]
    }
                  ]
                },"group_restaurant_stats": {
                  Row: {
                    "avg_ambience": number | null,"avg_cleanliness": number | null,"avg_food": number | null,"avg_overall": number | null,"avg_service": number | null,"avg_value": number | null,"dish_count": number | null,"group_id": string,"group_restaurant_id": string,"last_visited_on": string | null,"review_count": number | null,"visit_count": number | null,"would_visit_again_count": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "group_restaurants_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"member_profiles": {
                  Row: {
                    "accent_color": string,"avatar_path": string | null,"avatar_preset": string | null,"bio": string | null,"birthday_today": boolean | null,"cover_path": string | null,"current_city_id": string | null,"diet_preference": Database["public"]['Enums']["diet_preference"] | null,"display_name": string,"favorite_cuisines": (string)[] | null,"favorite_dishes": (string)[] | null,"favorite_emoji": string | null,"food_title": string | null,"hometown": string | null,"id": string,"spice_tolerance": number | null,"stats_visibility": Json | null,"username": string | null,"visibility": Database["public"]['Enums']["profile_visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                           "accent_color"?: string | null,"avatar_path"?: string | null,"avatar_preset"?: string | null,"bio"?: never,"birthday_today"?: never,"cover_path"?: string | null,"current_city_id"?: never,"diet_preference"?: never,"display_name"?: string | null,"favorite_cuisines"?: never,"favorite_dishes"?: never,"favorite_emoji"?: string | null,"food_title"?: string | null,"hometown"?: never,"id"?: string | null,"spice_tolerance"?: never,"stats_visibility"?: never,"username"?: string | null,"visibility"?: Database["public"]['Enums']["profile_visibility"] | null
                         }
                        Update: {
                           "accent_color"?: string | null,"avatar_path"?: string | null,"avatar_preset"?: string | null,"bio"?: never,"birthday_today"?: never,"cover_path"?: string | null,"current_city_id"?: never,"diet_preference"?: never,"display_name"?: string | null,"favorite_cuisines"?: never,"favorite_dishes"?: never,"favorite_emoji"?: string | null,"food_title"?: string | null,"hometown"?: never,"id"?: string | null,"spice_tolerance"?: never,"stats_visibility"?: never,"username"?: string | null,"visibility"?: Database["public"]['Enums']["profile_visibility"] | null
                         }
                        Relationships: [
                    
                  ]
                },"poll_results": {
                  Row: {
                    "group_restaurant_id": string | null,"label": string,"option_id": string,"poll_id": string,"sort_order": number,"vote_count": number | null,"voter_ids": (string)[] | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "poll_options_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurant_stats"
      referencedColumns: ["group_restaurant_id"]
    },{
      foreignKeyName: "poll_options_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "group_restaurants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "poll_options_group_restaurant_id_fkey"
      columns: ["group_restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurant_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "poll_options_poll_id_fkey"
      columns: ["poll_id"]
isOneToOne: false
      referencedRelation: "polls"
      referencedColumns: ["id"]
    }
                  ]
                },"restaurant_cards": {
                  Row: {
                    "added_by": string | null,"address_line": string | null,"avg_ambience": number | null,"avg_cleanliness": number | null,"avg_food": number | null,"avg_overall": number | null,"avg_service": number | null,"avg_value": number | null,"branch_name": string | null,"category_ids": (string)[] | null,"city_id": string,"city_name": string,"country_code": string,"cover_path": string | null,"created_at": string,"dish_count": number | null,"first_visited_on": string | null,"group_id": string,"id": string,"last_visited_on": string | null,"lat": number | null,"lng": number | null,"maps_url": string | null,"name": string,"neighborhood": string | null,"notes": string | null,"opening_hours": string | null,"phone": string | null,"postal_code": string | null,"price_level": number | null,"region_code": string | null,"region_id": string | null,"region_name": string | null,"restaurant_id": string,"review_count": number | null,"updated_at": string,"visit_count": number | null,"website": string | null,"would_visit_again_count": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "group_restaurants_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_restaurants_restaurant_id_fkey"
      columns: ["restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "restaurants_city_id_fkey"
      columns: ["city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "restaurants_country_code_fkey"
      columns: ["country_code"]
isOneToOne: false
      referencedRelation: "countries"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "restaurants_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "can_edit_collection":
{ Args: { "p_collection": string }; Returns: boolean
                           },
"can_read_collection":
{ Args: { "p_collection": string }; Returns: boolean
                           },
"can_see_restaurant":
{ Args: { "p_restaurant_id": string }; Returns: boolean
                           },
"close_poll":
{ Args: { "p_poll_id": string }; Returns: undefined
                           },
"create_group":
{ Args: { "p_description"?: string,"p_name": string }; Returns: {
              "avatar_path": string | null,
"created_at": string,
"created_by": string | null,
"description": string | null,
"id": string,
"name": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "groups"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_group_restaurant":
{ Args: { "p": Json,"p_group_id": string }; Returns: string
                           },
"create_invitation":
{ Args: { "p_expires_in_hours"?: number,"p_group_id": string,"p_max_uses"?: number,"p_requires_approval"?: boolean }; Returns: Json
                           },
"create_poll":
{ Args: { "p_allow_multiple"?: boolean,"p_city_id"?: string,"p_closes_at"?: string,"p_group_id": string,"p_options": Json,"p_post_to_chat"?: boolean,"p_scheduled_for"?: string,"p_title": string }; Returns: string
                           },
"decide_join_request":
{ Args: { "p_approve": boolean,"p_request_id": string }; Returns: undefined
                           },
"delete_group":
{ Args: { "p_group_id": string }; Returns: undefined
                           },
"delete_message":
{ Args: { "p_message_id": string }; Returns: undefined
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"dish_group":
{ Args: { "p_dish": string }; Returns: string
                           },
"edit_message":
{ Args: { "p_body": string,"p_message_id": string }; Returns: {
              "attachment_path": string | null,
"body": string | null,
"client_id": string,
"conversation_id": string,
"created_at": string,
"deleted_at": string | null,
"edited_at": string | null,
"group_id": string,
"id": string,
"kind": Database["public"]['Enums']["message_kind"],
"mentions": (string)[],
"pinned_at": string | null,
"pinned_by": string | null,
"ref_dish_id": string | null,
"ref_group_restaurant_id": string | null,
"ref_poll_id": string | null,
"reply_to_id": string | null,
"sender_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "messages"
        isOneToOne: true
        isSetofReturn: false
      } },
"expand_search_query":
{ Args: { "p_query": string }; Returns: string
                           },
"export_my_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"find_restaurant_duplicates":
{ Args: { "p_address"?: string,"p_city_id": string,"p_group_id": string,"p_lat"?: number,"p_lng"?: number,"p_name": string,"p_provider"?: string,"p_provider_place_id"?: string }; Returns: {
              "address_line": string,"branch_name": string,"city_name": string,"group_restaurant_id": string,"match_reason": string,"name": string,"score": number
            }[]
                           },
"gr_group":
{ Args: { "p_gr": string }; Returns: string
                           },
"group_role_of":
{ Args: { "p_group_id": string }; Returns: Database["public"]['Enums']["group_role"]
                           },
"is_blocked_by_me":
{ Args: { "p_user_id": string }; Returns: boolean
                           },
"is_group_admin":
{ Args: { "p_group_id": string }; Returns: boolean
                           },
"is_group_member":
{ Args: { "p_group_id": string }; Returns: boolean
                           },
"leave_group":
{ Args: { "p_group_id": string }; Returns: undefined
                           },
"mark_conversation_read":
{ Args: { "p_conversation_id": string }; Returns: undefined
                           },
"mark_notifications_read":
{ Args: { "p_ids"?: (string)[] }; Returns: number
                           },
"normalize_text":
{ Args: { "t": string }; Returns: string
                           },
"pin_message":
{ Args: { "p_message_id": string,"p_pinned": boolean }; Returns: undefined
                           },
"poll_group":
{ Args: { "p_poll": string }; Returns: string
                           },
"poll_is_open":
{ Args: { "p_poll": string }; Returns: boolean
                           },
"redeem_invitation":
{ Args: { "p_code": string }; Returns: Json
                           },
"register_device":
{ Args: { "p_platform": string,"p_token": string }; Returns: undefined
                           },
"remove_member":
{ Args: { "p_group_id": string,"p_user_id": string }; Returns: undefined
                           },
"revoke_invitation":
{ Args: { "p_invitation_id": string }; Returns: undefined
                           },
"search_group":
{ Args: { "p_city_id"?: string,"p_group_id": string,"p_limit"?: number,"p_query": string }; Returns: {
              "avg_rating": number,"city_name": string,"group_restaurant_id": string,"id": string,"kind": string,"rating_count": number,"score": number,"subtitle": string,"title": string
            }[]
                           },
"send_message":
{ Args: { "p_attachment_path"?: string,"p_body"?: string,"p_client_id": string,"p_group_id": string,"p_kind"?: Database["public"]['Enums']["message_kind"],"p_mentions"?: (string)[],"p_ref_dish_id"?: string,"p_ref_group_restaurant_id"?: string,"p_ref_poll_id"?: string,"p_reply_to_id"?: string }; Returns: {
              "attachment_path": string | null,
"body": string | null,
"client_id": string,
"conversation_id": string,
"created_at": string,
"deleted_at": string | null,
"edited_at": string | null,
"group_id": string,
"id": string,
"kind": Database["public"]['Enums']["message_kind"],
"mentions": (string)[],
"pinned_at": string | null,
"pinned_by": string | null,
"ref_dish_id": string | null,
"ref_group_restaurant_id": string | null,
"ref_poll_id": string | null,
"reply_to_id": string | null,
"sender_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "messages"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_member_role":
{ Args: { "p_group_id": string,"p_role": Database["public"]['Enums']["group_role"],"p_user_id": string }; Returns: undefined
                           },
"shares_group_with":
{ Args: { "p_user_id": string }; Returns: boolean
                           },
"text_match":
{ Args: { "p_hay": string,"p_needle": string }; Returns: number
                           },
"transfer_ownership":
{ Args: { "p_group_id": string,"p_new_owner": string }; Returns: undefined
                           },
"try_uuid":
{ Args: { "p": string }; Returns: string
                           },
"unread_counts":
{ Args: Record<PropertyKey, never>; Returns: {
              "conversation_id": string,"group_id": string,"unread": number
            }[]
                           },
"unregister_device":
{ Args: { "p_token": string }; Returns: undefined
                           },
"unvote_poll":
{ Args: { "p_option_id": string }; Returns: undefined
                           },
"vote_poll":
{ Args: { "p_option_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "category_kind": "cuisine"|"dish"|"tag","collection_visibility": "private"|"group","diet_preference": "vegetarian"|"eggetarian"|"non_vegetarian"|"vegan"|"no_preference","food_reaction": "helpful"|"fire"|"drool"|"spicy"|"heart"|"paisa_vasool"|"yum"|"meh"|"never_again"|"biryani_approved"|"home","group_role": "owner"|"admin"|"member","join_request_status": "pending"|"approved"|"rejected"|"cancelled","message_kind": "text"|"image"|"restaurant"|"dish"|"poll"|"system","profile_visibility": "group"|"private","reaction_target": "restaurant_review"|"dish_review"|"dish"|"group_restaurant"|"review_comment","report_reason": "spam"|"harassment"|"hate"|"sexual"|"violence"|"misinformation"|"privacy"|"other","report_status": "open"|"actioned"|"dismissed","report_target": "message"|"restaurant_review"|"dish_review"|"review_comment"|"profile"|"dish"|"group_restaurant"|"attachment","review_kind": "restaurant"|"dish","spice_feel": "too_mild"|"just_right"|"too_spicy"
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
            "category_kind": ["cuisine", "dish", "tag"],"collection_visibility": ["private", "group"],"diet_preference": ["vegetarian", "eggetarian", "non_vegetarian", "vegan", "no_preference"],"food_reaction": ["helpful", "fire", "drool", "spicy", "heart", "paisa_vasool", "yum", "meh", "never_again", "biryani_approved", "home"],"group_role": ["owner", "admin", "member"],"join_request_status": ["pending", "approved", "rejected", "cancelled"],"message_kind": ["text", "image", "restaurant", "dish", "poll", "system"],"profile_visibility": ["group", "private"],"reaction_target": ["restaurant_review", "dish_review", "dish", "group_restaurant", "review_comment"],"report_reason": ["spam", "harassment", "hate", "sexual", "violence", "misinformation", "privacy", "other"],"report_status": ["open", "actioned", "dismissed"],"report_target": ["message", "restaurant_review", "dish_review", "review_comment", "profile", "dish", "group_restaurant", "attachment"],"review_kind": ["restaurant", "dish"],"spice_feel": ["too_mild", "just_right", "too_spicy"]
          }
        }
} as const
