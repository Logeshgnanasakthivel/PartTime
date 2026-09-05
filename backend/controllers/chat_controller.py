from datetime import datetime
from fastapi import HTTPException
from backend.models.db import db
from backend.models.schemas import ChatMessageCreate

class ChatController:
    @staticmethod
    def send_chat_message(msg: ChatMessageCreate, current_user: dict) -> dict:
        msg_id = db.insert("chats", {
            "sender_id": current_user["id"],
            "receiver_id": msg.receiver_id,
            "job_id": msg.job_id,
            "content": msg.content,
            "image": msg.image or "",
            "timestamp": datetime.utcnow().isoformat()
        })
        return {"message": "Message sent successfully", "message_id": msg_id}

    @staticmethod
    def get_chat_messages(job_id: str, participant_id: str, current_user: dict) -> list:
        # Indexed query on chats-by-job instead of a full table scan. A job's chat is
        # normally just the two participants, so narrowing to the pair stays in Python.
        messages, _ = db.query_by_index(
            "chats", "chats-by-job", "job_id", job_id,
            sort_field="timestamp", limit=1000, ascending=True
        )

        filtered = []
        for msg in messages:
            s_id = msg.get("sender_id")
            r_id = msg.get("receiver_id")
            
            if (s_id == current_user["id"] and r_id == participant_id) or \
               (s_id == participant_id and r_id == current_user["id"]):
                filtered.append(msg)
                
        filtered.sort(key=lambda x: x.get("timestamp", ""))
        return filtered

    @staticmethod
    def get_active_chats(current_user: dict) -> list:
        # DynamoDB has no single index for "sender_id == me OR receiver_id == me", so this
        # runs two indexed queries and merges them in Python instead of one full table scan.
        sent, _ = db.query_by_index(
            "chats", "chats-by-sender", "sender_id", current_user["id"],
            sort_field="timestamp", limit=1000
        )
        received, _ = db.query_by_index(
            "chats", "chats-by-receiver", "receiver_id", current_user["id"],
            sort_field="timestamp", limit=1000
        )
        my_chats = sent + received

        # Group by (job_id, partner_id)
        conversations = {}
        for c in my_chats:
            job_id = c.get("job_id")
            s_id = c.get("sender_id")
            r_id = c.get("receiver_id")
            partner_id = r_id if s_id == current_user["id"] else s_id
            
            key = (job_id, partner_id)
            if key not in conversations:
                conversations[key] = c
            else:
                # Keep latest
                if c.get("timestamp", "") > conversations[key].get("timestamp", ""):
                    conversations[key] = c
                    
        partner_ids = {partner_id for (_, partner_id) in conversations.keys()}
        job_ids = {job_id for (job_id, _) in conversations.keys()}
        partners = db.find_by_ids("users", list(partner_ids))
        jobs = db.find_by_ids("jobs", list(job_ids))

        results = []
        for (job_id, partner_id), latest_msg in conversations.items():
            partner = partners.get(partner_id)
            job = jobs.get(job_id)

            if not partner or not job:
                continue

            results.append({
                "job_id": job_id,
                "job_title": job.get("title", "Unknown Job"),
                "partner_id": partner_id,
                "partner_name": partner.get("name", "User"),
                "partner_picture": partner.get("profile_picture"),
                "latest_message": latest_msg.get("content", ""),
                "latest_timestamp": latest_msg.get("timestamp", ""),
            })
            
        results.sort(key=lambda x: x.get("latest_timestamp", ""), reverse=True)
        return results
