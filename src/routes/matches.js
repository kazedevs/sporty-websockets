import { Router } from "express";
import { createMatchSchema, listMatchesQuerySchema } from "../validation/matches.js";
import { matches } from "../db/schema.js";
import { db } from "../db/db.js";
import { getMatchStatus } from "../utils/match-status.js";

export const matchRouter = Router();

const MAX_LIMIT = 100;

matchRouter.get('/', async (req, res) => {
    const parsed = listMatchesQuerySchema.safeParse(req.query);

    if(!parsed.success) {
        return res.status(400).json({
            error: "Invalid query parameters",
            details: parsed.error.errors,
        });
    }

    const limit = Math.min(parsed.data.limit ?? 50, MAX_LIMIT);

    try {
        const data = await db.select().from(matches).orderBy(matches.createdAt).limit(limit);
        res.json({ data });
    } catch (error) {
        console.error('Error fetching matches:', error);
        return res.status(500).json({
            message: "Error fetching matches",
            error: error.message
        });
    }
});

matchRouter.post('/', async (req, res) => {
    const parsed = createMatchSchema.safeParse(req.body);
    
    if(!parsed.success) {
        return res.status(400).json({
            error: "Invalid request data",
            details: parsed.error.errors,
        });
    }

    const { data: {startTime, endTime, homeScore, awayScore} = {} } = parsed;

    try {
        const [event] = await db.insert(matches).values({
            sport: parsed.data.sport,
            homeTeam: parsed.data.homeTeam,
            awayTeam: parsed.data.awayTeam,
            startTime: new Date(startTime),
            endTime: new Date(endTime),
            homeScore: homeScore ?? 0,
            awayScore: awayScore ?? 0,
            status: getMatchStatus(startTime, endTime)
        }).returning();

        if(res.app.locals.broadcastMatchCreated){
            res.app.locals.broadcastMatchCreated(event);
        }

        res.status(201).json({
            data: event,
            message: "Match created successfully"
        });
    } catch (error) {
        console.error('Error creating match:', error);
        return res.status(500).json({
            message: "Error creating match",
            error: error.message
        });
    }
});