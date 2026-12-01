import { BaseRepository } from './base.repository.js';
import { User } from '../types/index.js';
export class UserRepository extends BaseRepository<User> {
  constructor() {
    super('users');
  }

  async findById(id: string): Promise<User | null> {
    return await super.findById(id);
  }

  async findByEmail(email: string): Promise<User | null> {
    if (!email) return null;
    const cleanEmail = email.trim().toLowerCase();
    const user = await this.findOne([{ field: 'email', operator: '==', value: cleanEmail }]);
    if (user) return user;

    return null;
  }

  async findByUsername(username: string): Promise<User | null> {
    if (!username) return null;
    const cleanUsername = username.trim().toLowerCase().replace(/^@/, '');
    const user = await this.findOne([{ field: 'username', operator: '==', value: cleanUsername }]);
    if (user) return user;

    return null;
  }
}

export const userRepository = new UserRepository();

