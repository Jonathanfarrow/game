import { BaseRepository } from './BaseRepository';
import { 
    Quest, 
    QuestInstance, 
    CreateQuestData, 
    UpdateQuestData,
    QuestObjectiveState,
    QuestParticipant,
    QuestState,
    QuestProgress
} from '../../types/Quest';
import { Logger } from '../../utils/Logger';

/**
 * Quest data access layer
 * Handles all quest-related database operations with full multiplayer support
 */
export class QuestRepository extends BaseRepository {
    constructor() {
        super('quests');
    }

    // === Quest Template Operations ===

    async createQuest(data: CreateQuestData): Promise<Quest> {
        const client = await this.db.getClient();
        
        try {
            await client.query('BEGIN');

            // Insert quest
            const questResult = await client.query(`
                INSERT INTO quests (
                    world_id, name, description, category, difficulty,
                    max_participants, is_repeatable, cooldown_hours, auto_accept,
                    npc_giver_id, start_dialogue, completion_dialogue,
                    abandonment_allowed, time_limit_minutes, metadata
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
                RETURNING *
            `, [
                data.world_id, data.name, data.description, data.category, data.difficulty,
                data.max_participants, data.is_repeatable || false, data.cooldown_hours,
                data.auto_accept || false, data.npc_giver_id, data.start_dialogue,
                data.completion_dialogue, data.abandonment_allowed || true,
                data.time_limit_minutes, JSON.stringify(data.metadata || {})
            ]);

            const quest: Quest = questResult.rows[0];

            // Insert objectives
            if (data.objectives && data.objectives.length > 0) {
                await this.insertQuestObjectives(client, quest.id, data.objectives);
            }

            // Insert requirements
            if (data.requirements && data.requirements.length > 0) {
                await this.insertQuestRequirements(client, quest.id, data.requirements);
            }

            // Insert rewards
            if (data.rewards && data.rewards.length > 0) {
                await this.insertQuestRewards(client, quest.id, data.rewards);
            }

            // Insert flags
            if (data.flags && data.flags.length > 0) {
                await this.insertQuestFlags(client, quest.id, data.flags);
            }

            await client.query('COMMIT');
            return await this.getQuestById(quest.id);

        } catch (error) {
            await client.query('ROLLBACK');
            this.logger.error('Error creating quest:', error);
            throw error;
        } finally {
            client.release();
        }
    }

    async getQuestById(questId: string): Promise<Quest> {
        const result = await this.db.query(`
            SELECT q.*,
                   array_agg(DISTINCT jsonb_build_object(
                       'id', qo.id,
                       'type', qo.type,
                       'title', qo.title,
                       'description', qo.description,
                       'required', qo.required,
                       'completed', false,
                       'progress', 0,
                       'maxProgress', qo.max_progress,
                       'conditions', qo.conditions,
                       'rewards', qo.rewards
                   )) FILTER (WHERE qo.id IS NOT NULL) as objectives,
                   array_agg(DISTINCT qr.*) FILTER (WHERE qr.id IS NOT NULL) as requirements,
                   array_agg(DISTINCT qrew.*) FILTER (WHERE qrew.id IS NOT NULL) as rewards,
                   array_agg(DISTINCT qf.*) FILTER (WHERE qf.id IS NOT NULL) as flags
            FROM quests q
            LEFT JOIN quest_objectives qo ON q.id = qo.quest_id
            LEFT JOIN quest_requirements qr ON q.id = qr.quest_id
            LEFT JOIN quest_rewards qrew ON q.id = qrew.quest_id
            LEFT JOIN quest_flags qf ON q.id = qf.quest_id
            WHERE q.id = $1
            GROUP BY q.id
        `, [questId]);

        if (result.rows.length === 0) {
            throw new Error(`Quest ${questId} not found`);
        }

        return this.mapQuestRow(result.rows[0]);
    }

    async getQuestsByWorld(worldId: number): Promise<Quest[]> {
        const result = await this.db.query(`
            SELECT q.*,
                   array_agg(DISTINCT jsonb_build_object(
                       'id', qo.id,
                       'type', qo.type,
                       'title', qo.title,
                       'description', qo.description,
                       'required', qo.required,
                       'completed', false,
                       'progress', 0,
                       'maxProgress', qo.max_progress,
                       'conditions', qo.conditions,
                       'rewards', qo.rewards
                   )) FILTER (WHERE qo.id IS NOT NULL) as objectives,
                   array_agg(DISTINCT qr.*) FILTER (WHERE qr.id IS NOT NULL) as requirements,
                   array_agg(DISTINCT qrew.*) FILTER (WHERE qrew.id IS NOT NULL) as rewards,
                   array_agg(DISTINCT qf.*) FILTER (WHERE qf.id IS NOT NULL) as flags
            FROM quests q
            LEFT JOIN quest_objectives qo ON q.id = qo.quest_id
            LEFT JOIN quest_requirements qr ON q.id = qr.quest_id
            LEFT JOIN quest_rewards qrew ON q.id = qrew.quest_id
            LEFT JOIN quest_flags qf ON q.id = qf.quest_id
            WHERE q.world_id = $1
            GROUP BY q.id
            ORDER BY q.created_at DESC
        `, [worldId]);

        return result.rows.map(row => this.mapQuestRow(row));
    }

    // === Quest Instance Operations ===

    async createQuestInstance(questId: string, worldId: number, leaderId: number): Promise<QuestInstance> {
        const client = await this.db.getClient();
        
        try {
            await client.query('BEGIN');

            // Get quest template
            const quest = await this.getQuestById(questId);

            // Calculate expiry time
            const expiresAt = quest.time_limit_minutes 
                ? new Date(Date.now() + quest.time_limit_minutes * 60 * 1000)
                : null;

            // Create instance
            const instanceResult = await client.query(`
                INSERT INTO quest_instances (
                    quest_id, world_id, state, expires_at, metadata
                ) VALUES ($1, $2, $3, $4, $5)
                RETURNING *
            `, [questId, worldId, QuestState.ACTIVE, expiresAt, JSON.stringify({})]);

            const instance = instanceResult.rows[0];

            // Add leader as participant
            await client.query(`
                INSERT INTO quest_participants (
                    quest_instance_id, player_id, role, contribution_score, individual_objectives
                ) VALUES ($1, $2, $3, $4, $5)
            `, [instance.id, leaderId, 'leader', 0, JSON.stringify([])]);

            // Initialize objective states
            for (const objective of quest.objectives) {
                await client.query(`
                    INSERT INTO quest_objective_states (
                        quest_instance_id, objective_id, progress, completed, metadata
                    ) VALUES ($1, $2, $3, $4, $5)
                `, [instance.id, objective.id, 0, false, JSON.stringify({})]);
            }

            await client.query('COMMIT');
            return await this.getQuestInstanceById(instance.id);

        } catch (error) {
            await client.query('ROLLBACK');
            this.logger.error('Error creating quest instance:', error);
            throw error;
        } finally {
            client.release();
        }
    }

    async getQuestInstanceById(instanceId: string): Promise<QuestInstance> {
        const result = await this.db.query(`
            SELECT qi.*,
                   array_agg(DISTINCT jsonb_build_object(
                       'player_id', qp.player_id,
                       'role', qp.role,
                       'joined_at', qp.joined_at,
                       'contribution_score', qp.contribution_score,
                       'individual_objectives', qp.individual_objectives
                   )) FILTER (WHERE qp.player_id IS NOT NULL) as participants,
                   array_agg(DISTINCT jsonb_build_object(
                       'objective_id', qos.objective_id,
                       'progress', qos.progress,
                       'completed', qos.completed,
                       'completed_by', qos.completed_by,
                       'completed_at', qos.completed_at,
                       'metadata', qos.metadata
                   )) FILTER (WHERE qos.objective_id IS NOT NULL) as objectives
            FROM quest_instances qi
            LEFT JOIN quest_participants qp ON qi.id = qp.quest_instance_id
            LEFT JOIN quest_objective_states qos ON qi.id = qos.quest_instance_id
            WHERE qi.id = $1
            GROUP BY qi.id
        `, [instanceId]);

        if (result.rows.length === 0) {
            throw new Error(`Quest instance ${instanceId} not found`);
        }

        return this.mapQuestInstanceRow(result.rows[0]);
    }

    async getActiveQuestsByPlayer(playerId: number): Promise<QuestInstance[]> {
        const result = await this.db.query(`
            SELECT qi.*,
                   array_agg(DISTINCT jsonb_build_object(
                       'player_id', qp.player_id,
                       'role', qp.role,
                       'joined_at', qp.joined_at,
                       'contribution_score', qp.contribution_score,
                       'individual_objectives', qp.individual_objectives
                   )) FILTER (WHERE qp.player_id IS NOT NULL) as participants,
                   array_agg(DISTINCT jsonb_build_object(
                       'objective_id', qos.objective_id,
                       'progress', qos.progress,
                       'completed', qos.completed,
                       'completed_by', qos.completed_by,
                       'completed_at', qos.completed_at,
                       'metadata', qos.metadata
                   )) FILTER (WHERE qos.objective_id IS NOT NULL) as objectives
            FROM quest_instances qi
            INNER JOIN quest_participants qp ON qi.id = qp.quest_instance_id
            LEFT JOIN quest_objective_states qos ON qi.id = qos.quest_instance_id
            WHERE qp.player_id = $1 AND qi.state = $2
            GROUP BY qi.id
            ORDER BY qi.started_at DESC
        `, [playerId, QuestState.ACTIVE]);

        return result.rows.map(row => this.mapQuestInstanceRow(row));
    }

    async updateQuestProgress(progress: QuestProgress): Promise<boolean> {
        const client = await this.db.getClient();
        
        try {
            await client.query('BEGIN');

            // Update objective progress
            const result = await client.query(`
                UPDATE quest_objective_states 
                SET progress = LEAST(progress + $1, 
                    (SELECT max_progress FROM quest_objectives WHERE id = $2)),
                    completed = CASE 
                        WHEN LEAST(progress + $1, 
                            (SELECT max_progress FROM quest_objectives WHERE id = $2)
                        ) >= (SELECT max_progress FROM quest_objectives WHERE id = $2) 
                        THEN true 
                        ELSE completed 
                    END,
                    completed_at = CASE 
                        WHEN NOT completed AND LEAST(progress + $1, 
                            (SELECT max_progress FROM quest_objectives WHERE id = $2)
                        ) >= (SELECT max_progress FROM quest_objectives WHERE id = $2) 
                        THEN NOW() 
                        ELSE completed_at 
                    END,
                    completed_by = CASE 
                        WHEN NOT completed AND LEAST(progress + $1, 
                            (SELECT max_progress FROM quest_objectives WHERE id = $2)
                        ) >= (SELECT max_progress FROM quest_objectives WHERE id = $2) 
                        THEN array_append(COALESCE(completed_by, ARRAY[]::integer[]), $4)
                        ELSE completed_by 
                    END,
                    metadata = $5
                WHERE quest_instance_id = $3 AND objective_id = $2
                RETURNING completed
            `, [
                progress.progress_delta,
                progress.objective_id,
                progress.quest_instance_id,
                progress.player_id,
                JSON.stringify(progress.metadata || {})
            ]);

            if (result.rows.length === 0) {
                await client.query('ROLLBACK');
                return false;
            }

            // Update participant contribution
            await client.query(`
                UPDATE quest_participants 
                SET contribution_score = contribution_score + $1
                WHERE quest_instance_id = $2 AND player_id = $3
            `, [Math.abs(progress.progress_delta), progress.quest_instance_id, progress.player_id]);

            await client.query('COMMIT');
            return true;

        } catch (error) {
            await client.query('ROLLBACK');
            this.logger.error('Error updating quest progress:', error);
            throw error;
        } finally {
            client.release();
        }
    }

    async completeQuestInstance(instanceId: string): Promise<boolean> {
        const result = await this.db.query(`
            UPDATE quest_instances 
            SET state = $1, completed_at = NOW()
            WHERE id = $2 AND state = $3
            RETURNING id
        `, [QuestState.COMPLETED, instanceId, QuestState.ACTIVE]);

        return result.rows.length > 0;
    }

    async failQuestInstance(instanceId: string): Promise<boolean> {
        const result = await this.db.query(`
            UPDATE quest_instances 
            SET state = $1, failed_at = NOW()
            WHERE id = $2 AND state = $3
            RETURNING id
        `, [QuestState.FAILED, instanceId, QuestState.ACTIVE]);

        return result.rows.length > 0;
    }

    async abandonQuestInstance(instanceId: string, playerId: number): Promise<boolean> {
        const client = await this.db.getClient();
        
        try {
            await client.query('BEGIN');

            // Remove player from quest
            await client.query(`
                DELETE FROM quest_participants 
                WHERE quest_instance_id = $1 AND player_id = $2
            `, [instanceId, playerId]);

            // Check if quest has any participants left
            const participantCount = await client.query(`
                SELECT COUNT(*) as count 
                FROM quest_participants 
                WHERE quest_instance_id = $1
            `, [instanceId]);

            // If no participants left, abandon the quest
            if (participantCount.rows[0].count === '0') {
                await client.query(`
                    UPDATE quest_instances 
                    SET state = $1 
                    WHERE id = $2
                `, [QuestState.ABANDONED, instanceId]);
            }

            await client.query('COMMIT');
            return true;

        } catch (error) {
            await client.query('ROLLBACK');
            this.logger.error('Error abandoning quest instance:', error);
            throw error;
        } finally {
            client.release();
        }
    }

    // === Helper Methods ===

    private async insertQuestObjectives(client: any, questId: string, objectives: any[]): Promise<void> {
        for (const obj of objectives) {
            await client.query(`
                INSERT INTO quest_objectives (
                    quest_id, type, title, description, required, max_progress, conditions, rewards
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            `, [
                questId, obj.type, obj.title, obj.description,
                obj.required, obj.maxProgress, JSON.stringify(obj.conditions || []),
                JSON.stringify(obj.rewards || [])
            ]);
        }
    }

    private async insertQuestRequirements(client: any, questId: string, requirements: any[]): Promise<void> {
        for (const req of requirements) {
            await client.query(`
                INSERT INTO quest_requirements (
                    quest_id, type, level, quest_id_required, flag_name, flag_value,
                    item_id, quantity, class_name, metadata
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            `, [
                questId, req.type, req.level, req.questId, req.flagName,
                req.flagValue, req.itemId, req.quantity, req.className,
                JSON.stringify(req.metadata || {})
            ]);
        }
    }

    private async insertQuestRewards(client: any, questId: string, rewards: any[]): Promise<void> {
        for (const reward of rewards) {
            await client.query(`
                INSERT INTO quest_rewards (
                    quest_id, type, item_id, quantity, experience, currency,
                    flag_name, flag_value, metadata
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            `, [
                questId, reward.type, reward.itemId, reward.quantity,
                reward.experience, reward.currency, reward.flagName,
                reward.flagValue, JSON.stringify(reward.metadata || {})
            ]);
        }
    }

    private async insertQuestFlags(client: any, questId: string, flags: any[]): Promise<void> {
        for (const flag of flags) {
            await client.query(`
                INSERT INTO quest_flags (
                    quest_id, name, value, description
                ) VALUES ($1, $2, $3, $4)
            `, [questId, flag.name, flag.value, flag.description]);
        }
    }

    private mapQuestRow(row: any): Quest {
        return {
            ...row,
            objectives: row.objectives || [],
            requirements: row.requirements || [],
            rewards: row.rewards || [],
            flags: row.flags || [],
            metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata
        };
    }

    private mapQuestInstanceRow(row: any): QuestInstance {
        return {
            ...row,
            participants: (row.participants || []).map((p: any) => ({
                ...p,
                individual_objectives: typeof p.individual_objectives === 'string' 
                    ? JSON.parse(p.individual_objectives) 
                    : p.individual_objectives
            })),
            objectives: row.objectives || [],
            metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata
        };
    }

    // === Missing Methods (TODO: Implement properly) ===

    async batchUpdateProgress(updates: any[]): Promise<void> {
        // TODO: Implement batch progress updates
        this.logger.debug(`Batch update progress called with ${updates.length} updates`);
    }

    async markQuestCompletable(instanceId: string, completable: boolean): Promise<void> {
        // TODO: Implement quest completable marking
        this.logger.debug(`Mark quest ${instanceId} as completable: ${completable}`);
    }
}