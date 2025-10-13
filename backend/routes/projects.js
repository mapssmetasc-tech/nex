const express = require('express');
const router = express.Router();
const { db } = require('../config/database');
const { protect, checkCompanyAccess } = require('../middleware/auth');

// @route   POST /api/projects
// @desc    Create project
// @access  Private
router.post('/', protect, checkCompanyAccess, (req, res) => {
  try {
    const {
      company_id, name, description, status, priority, start_date, end_date, budget
    } = req.body;

    const result = db.prepare(`
      INSERT INTO projects (
        company_id, name, description, status, priority, start_date, end_date, budget, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      company_id, name, description || null, status || 'planning', priority || 'medium',
      start_date || null, end_date || null, budget || null, req.user.id
    );

    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      success: true,
      project: formatProject(project)
    });
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/projects
// @desc    Get projects for company
// @access  Private
router.get('/', protect, (req, res) => {
  try {
    const { company_id, status } = req.query;

    if (!company_id) {
      return res.status(400).json({ message: 'Company ID is required' });
    }

    // Check company access
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(company_id);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }

    if (company.owner_id !== req.user.id) {
      const employee = db.prepare('SELECT * FROM employees WHERE company_id = ? AND user_id = ?')
        .get(company_id, req.user.id);
      if (!employee) {
        return res.status(403).json({ message: 'Not authorized' });
      }
    }

    let query = 'SELECT * FROM projects WHERE company_id = ?';
    const params = [company_id];

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }

    query += ' ORDER BY created_at DESC';

    const projects = db.prepare(query).all(...params);

    res.json({
      success: true,
      projects: projects.map(formatProject)
    });
  } catch (error) {
    console.error('Get projects error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/projects/:id
// @desc    Get project by ID with tasks
// @access  Private
router.get('/:id', protect, (req, res) => {
  try {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check company access
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(project.company_id);
    if (company.owner_id !== req.user.id) {
      const employee = db.prepare('SELECT * FROM employees WHERE company_id = ? AND user_id = ?')
        .get(project.company_id, req.user.id);
      if (!employee) {
        return res.status(403).json({ message: 'Not authorized' });
      }
    }

    // Get tasks
    const tasks = db.prepare(`
      SELECT t.*, u.first_name, u.last_name
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      WHERE t.project_id = ?
      ORDER BY t.created_at DESC
    `).all(req.params.id);

    res.json({
      success: true,
      project: {
        ...formatProject(project),
        tasks: tasks.map(t => ({
          id: t.id,
          title: t.title,
          description: t.description,
          status: t.status,
          priority: t.priority,
          dueDate: t.due_date,
          completedAt: t.completed_at,
          assignedTo: t.assigned_to ? {
            id: t.assigned_to,
            name: `${t.first_name} ${t.last_name}`
          } : null,
          createdAt: t.created_at
        }))
      }
    });
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/projects/:id
// @desc    Update project
// @access  Private
router.put('/:id', protect, (req, res) => {
  try {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check company access
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(project.company_id);
    if (company.owner_id !== req.user.id) {
      const employee = db.prepare('SELECT * FROM employees WHERE company_id = ? AND user_id = ?')
        .get(project.company_id, req.user.id);
      if (!employee) {
        return res.status(403).json({ message: 'Not authorized' });
      }
    }

    const { name, description, status, priority, start_date, end_date, budget, progress } = req.body;

    const updates = [];
    const values = [];

    if (name !== undefined) { updates.push('name = ?'); values.push(name); }
    if (description !== undefined) { updates.push('description = ?'); values.push(description); }
    if (status !== undefined) { updates.push('status = ?'); values.push(status); }
    if (priority !== undefined) { updates.push('priority = ?'); values.push(priority); }
    if (start_date !== undefined) { updates.push('start_date = ?'); values.push(start_date); }
    if (end_date !== undefined) { updates.push('end_date = ?'); values.push(end_date); }
    if (budget !== undefined) { updates.push('budget = ?'); values.push(budget); }
    if (progress !== undefined) { updates.push('progress = ?'); values.push(progress); }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    updates.push('updated_at = ?');
    values.push(Math.floor(Date.now() / 1000));
    values.push(req.params.id);

    db.prepare(`UPDATE projects SET ${updates.join(', ')} WHERE id = ?`).run(...values);

    const updatedProject = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);

    res.json({
      success: true,
      project: formatProject(updatedProject)
    });
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/projects/:id/tasks
// @desc    Add task to project
// @access  Private
router.post('/:id/tasks', protect, (req, res) => {
  try {
    const { title, description, status, priority, assigned_to, due_date } = req.body;

    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const result = db.prepare(`
      INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      req.params.id, title, description || null, status || 'todo', priority || 'medium',
      assigned_to || null, due_date || null
    );

    res.status(201).json({
      success: true,
      task: {
        id: result.lastInsertRowid,
        title,
        status: status || 'todo'
      }
    });
  } catch (error) {
    console.error('Add task error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/projects/:projectId/tasks/:taskId
// @desc    Update task
// @access  Private
router.put('/:projectId/tasks/:taskId', protect, (req, res) => {
  try {
    const task = db.prepare('SELECT * FROM tasks WHERE id = ? AND project_id = ?')
      .get(req.params.taskId, req.params.projectId);

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const { title, description, status, priority, assigned_to, due_date } = req.body;

    const updates = [];
    const values = [];

    if (title !== undefined) { updates.push('title = ?'); values.push(title); }
    if (description !== undefined) { updates.push('description = ?'); values.push(description); }
    if (status !== undefined) {
      updates.push('status = ?');
      values.push(status);
      if (status === 'done' && task.status !== 'done') {
        updates.push('completed_at = ?');
        values.push(Math.floor(Date.now() / 1000));
      }
    }
    if (priority !== undefined) { updates.push('priority = ?'); values.push(priority); }
    if (assigned_to !== undefined) { updates.push('assigned_to = ?'); values.push(assigned_to); }
    if (due_date !== undefined) { updates.push('due_date = ?'); values.push(due_date); }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    updates.push('updated_at = ?');
    values.push(Math.floor(Date.now() / 1000));
    values.push(req.params.taskId);

    db.prepare(`UPDATE tasks SET ${updates.join(', ')} WHERE id = ?`).run(...values);

    res.json({
      success: true,
      message: 'Task updated'
    });
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function
function formatProject(project) {
  return {
    id: project.id,
    companyId: project.company_id,
    name: project.name,
    description: project.description,
    status: project.status,
    priority: project.priority,
    startDate: project.start_date,
    endDate: project.end_date,
    budget: project.budget,
    progress: project.progress,
    createdBy: project.created_by,
    createdAt: project.created_at,
    updatedAt: project.updated_at
  };
}

module.exports = router;
