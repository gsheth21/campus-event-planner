import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { MongoClient, Db, Collection, Filter, UpdateFilter, OptionalUnlessRequiredId, Document, WithId } from 'mongodb';

@Injectable()
export class MongoService implements OnModuleInit, OnModuleDestroy {
    private client: MongoClient;
    private db: Db;

    async onModuleInit() {
        // Initialize MongoDB connection
        const uri = process.env.MONGODB_URI || 'mongodb+srv://gaurav:80xNgMwwKue2UEQE@cluster0.nire4b7.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0';
        const dbName = process.env.MONGODB_DB_NAME || 'campus-event-planner';
        
        this.client = new MongoClient(uri);
        await this.client.connect();
        this.db = this.client.db(dbName);
        
        console.log(`Connected to MongoDB database: ${dbName}`);
    }

    async onModuleDestroy() {
        // Clean up MongoDB connection
        if (this.client) {
            await this.client.close();
            console.log('MongoDB connection closed');
        }
    }

    /**
     * Get the database instance for direct operations
     * @returns MongoDB database instance
     */
    getDB(): Db {
        if (!this.db) {
            throw new Error('Database connection not initialized');
        }
        return this.db;
    }

    /**
     * Get all collection names in the database
     * @returns Array of collection names
     */
    async findCollections(): Promise<string[]> {
        if (!this.db) {
            throw new Error('Database connection not initialized');
        }
        const collections = await this.db.listCollections().toArray();
        return collections.map(collection => collection.name);
    }

    /**
     * Get a MongoDB collection with type safety
     * @param name Collection name
     * @returns Typed MongoDB collection
     */
    getCollection<T extends Document = Document>(name: string): Collection<T> {
        return this.db.collection<T>(name);
    }

    /**
     * Find all documents in a collection
     * @param name Collection name
     * @param filter Optional filter criteria
     * @returns Array of documents
     */
    async findAll<T extends Document = Document>(name: string, filter: Filter<T> = {}): Promise<WithId<T>[]> {
        const collection = this.getCollection<T>(name);
        return await collection.find(filter).toArray();
    }

    /**
     * Find a single document in a collection
     * @param name Collection name
     * @param filter Filter criteria
     * @returns Single document or null
     */
    async findOne<T extends Document = Document>(name: string, filter: Filter<T>): Promise<WithId<T> | null> {
        const collection = this.getCollection<T>(name);
        return await collection.findOne(filter);
    }

    /**
     * Insert a single document into a collection
     * @param name Collection name
     * @param doc Document to insert
     * @returns Inserted document ID
     */
    async insertOne<T extends Document = Document>(name: string, doc: OptionalUnlessRequiredId<T>): Promise<any> {
        const collection = this.getCollection<T>(name);
        const result = await collection.insertOne(doc);
        return result.insertedId;
    }

    /**
     * Update a single document in a collection
     * @param name Collection name
     * @param filter Filter criteria
     * @param update Update operations
     * @returns Update result
     */
    async updateOne<T extends Document = Document>(
        name: string, 
        filter: Filter<T>, 
        update: UpdateFilter<T>
    ): Promise<boolean> {
        const collection = this.getCollection<T>(name);
        const result = await collection.updateOne(filter, update);
        return result.modifiedCount > 0;
    }

    /**
     * Delete a single document from a collection
     * @param name Collection name
     * @param filter Filter criteria
     * @returns True if document was deleted
     */
    async deleteOne<T extends Document = Document>(name: string, filter: Filter<T>): Promise<boolean> {
        const collection = this.getCollection<T>(name);
        const result = await collection.deleteOne(filter);
        return result.deletedCount > 0;
    }

    /**
     * Check if the database connection is healthy
     * @returns Connection status
     */
    async isConnected(): Promise<boolean> {
        try {
            await this.client.db().admin().ping();
            return true;
        } catch (error) {
            return false;
        }
    }
}