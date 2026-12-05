import { pool } from '../db/pool.js';
import type { StaffMember, StaffQueryOptions, PaginatedStaff } from '../types/staff.js';

export class StaffError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'StaffError';
  }
}

/**
 * List all staff accounts (admin and tailor) with pagination and search.
 * Strictly restricted to admin. Never exposes password hashes or tokens.
 */
export async function getStaffList(options: StaffQueryOptions): Promise<PaginatedStaff> {
  if (!pool) {
    throw new StaffError(503, 'Database service is currently unavailable.');
  }

  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 10));
  const offset = (page - 1) * limit;
  const search = options.search?.trim();
  const roleFilter = options.role;
  const isActive = options.is_active;

  // Base condition: only staff roles (admin, tailor)
  const conditions: string[] = ["role IN ('admin', 'tailor')"];
  const params: unknown[] = [];

  if (search) {
    params.push(`%${search}%`);
    const pIndex = params.length;
    conditions.push(`(full_name ILIKE $${pIndex} OR email ILIKE $${pIndex} OR phone ILIKE $${pIndex})`);
  }

  if (roleFilter) {
    if (!['admin', 'tailor'].includes(roleFilter)) {
      throw new StaffError(400, 'Invalid role filter. Must be "admin" or "tailor".');
    }
    params.push(roleFilter);
    conditions.push(`role = $${params.length}`);
  }

  if (isActive !== undefined) {
    params.push(isActive);
    conditions.push(`is_active = $${params.length}`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // 1. Total matching count
  const countQuery = `SELECT COUNT(*) AS total FROM users ${whereClause};`;
  const countResult = await pool.query<{ total: string }>(countQuery, params);
  const total = parseInt(countResult.rows[0]?.total || '0', 10);

  // 2. Paginated rows
  const dataParams = [...params, limit, offset];
  const limitIndex = dataParams.length - 1;
  const offsetIndex = dataParams.length;

  const dataQuery = `
    SELECT id, full_name, email, phone, role, is_active, created_at, updated_at
    FROM users
    ${whereClause}
    ORDER BY created_at DESC
    LIMIT $${limitIndex} OFFSET $${offsetIndex};
  `;

  const dataResult = await pool.query<StaffMember>(dataQuery, dataParams);

  return {
    staff: dataResult.rows,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}
