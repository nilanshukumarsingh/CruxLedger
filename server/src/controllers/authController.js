import bcrypt from 'bcryptjs';
import { User, Workspace } from '../models/index.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { slugify } from '../utils/slug.js';
import { signToken, setAuthCookie, clearAuthCookie } from '../middleware/auth.js';

async function generateUniqueWorkspaceSlug(baseName) {
  const base = slugify(baseName) || 'workspace';
  let candidate = base;
  let suffix = 1;
  while (await Workspace.exists({ slug: candidate })) {
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }
  return candidate;
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, workspaceName } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, passwordHash });

  const wsName = workspaceName?.trim() || `${name.split(' ')[0]}'s Workspace`;
  const slug = await generateUniqueWorkspaceSlug(wsName);
  const workspace = await Workspace.create({
    name: wsName,
    slug,
    ownerId: user._id,
    members: [{ userId: user._id, role: 'OWNER' }],
  });

  const token = signToken(user._id);
  setAuthCookie(res, token);

  res.status(201).json({
    user: user.toSafeJSON(),
    token,
    workspaces: [
      {
        id: workspace._id.toString(),
        _id: workspace._id.toString(),
        name: workspace.name,
        slug: workspace.slug,
        role: 'OWNER',
      },
    ],
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const workspaces = await Workspace.find({ 'members.userId': user._id }).sort({ createdAt: 1 }).lean();
  const token = signToken(user._id);
  setAuthCookie(res, token);

  res.json({
    user: user.toSafeJSON(),
    token,
    workspaces: workspaces.map((ws) => {
      const m = ws.members.find((mem) => String(mem.userId) === String(user._id));
      return {
        id: String(ws._id),
        _id: String(ws._id),
        name: ws.name,
        slug: ws.slug,
        role: m?.role || 'VIEWER',
      };
    }),
  });
});

export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

export const me = asyncHandler(async (req, res) => {
  const workspaces = await Workspace.find({ 'members.userId': req.user._id }).sort({ createdAt: 1 }).lean();
  res.json({
    user: req.user.toSafeJSON(),
    workspaces: workspaces.map((ws) => {
      const m = ws.members.find((mem) => String(mem.userId) === String(req.user._id));
      return {
        id: String(ws._id),
        _id: String(ws._id),
        name: ws.name,
        slug: ws.slug,
        role: m?.role || 'VIEWER',
      };
    }),
  });
});
