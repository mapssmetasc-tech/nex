const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { requireCompanyAccess, requirePermission } = require('../middleware/auth');

const router = express.Router();

// Get projects for a company
router.get('/:companyId/projects', requireCompanyAccess, requirePermission('view_projects'), async (req, res) => {
  try {
    const { companyId } = req.params;
    const { 
      status, priority, projectManagerId, clientId, search,
      limit = 20, offset = 0, sortBy = 'created_at', sortOrder = 'DESC'
    } = req.query;

    let query = `
      SELECT 
        p.*,
        pm.first_name as pm_first_name, pm.last_name as pm_last_name,
        pm.profile_picture as pm_profile_picture,
        cc.first_name as client_first_name, cc.last_name as client_last_name,
        cc.company_name as client_company_name,
        (SELECT COUNT(*) FROM project_tasks WHERE project_id = p.id) as total_tasks,
        (SELECT COUNT(*) FROM project_tasks WHERE project_id = p.id AND status = 'completed') as completed_tasks
      FROM projects p
      LEFT JOIN employees e ON p.project_manager_id = e.id
      LEFT JOIN users pm ON e.user_id = pm.id
      LEFT JOIN crm_contacts cc ON p.client_id = cc.id
      WHERE p.company_id = ?
    `;
    
    const params = [companyId];

    if (status) {
      query += ` AND p.status = ?`;
      params.push(status);
    }

    if (priority) {
      query += ` AND p.priority = ?`;
      params.push(priority);
    }

    if (projectManagerId) {
      query += ` AND p.project_manager_id = ?`;
      params.push(projectManagerId);
    }

    if (clientId) {
      query += ` AND p.client_id = ?`;
      params.push(clientId);
    }

    if (search) {
      query += ` AND (p.name LIKE ? OR p.description LIKE ?)`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm);
    }

    // Validate sort parameters
    const allowedSortFields = ['created_at', 'name', 'start_date', 'end_date', 'priority', 'status'];
    const allowedSortOrders = ['ASC', 'DESC'];
    
    const validSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'created_at';
    const validSortOrder = allowedSortOrders.includes(sortOrder.toUpperCase()) ? sortOrder.toUpperCase() : 'DESC';

    query += ` ORDER BY p.${validSortBy} ${validSortOrder}`;
    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const projects = await db.all(query, params);

    // Parse JSON fields
    projects.forEach(project => {
      project.tags = project.tags ? JSON.parse(project.tags) : [];
      project.attachments = project.attachments ? JSON.parse(project.attachments) : [];
    });

    res.json({ projects });

  } catch (error) {
    console.error('Get projects error:', error);
    res.status(500).json({ message: 'Failed to get projects' });
  }
});

// Get project by ID
router.get('/:companyId/projects/:projectId', requireCompanyAccess, requirePermission('view_projects'), async (req, res) => {
  try {
    const { companyId, projectId } = req.params;

    const project = await db.get(`
      SELECT 
        p.*,
        pm.first_name as pm_first_name, pm.last_name as pm_last_name,
        pm.profile_picture as pm_profile_picture,
        cc.first_name as client_first_name, cc.last_name as client_last_name,
        cc.company_name as client_company_name, cc.email as client_email,
        cc.phone as client_phone
      FROM projects p
      LEFT JOIN employees e ON p.project_manager_id = e.id
      LEFT JOIN users pm ON e.user_id = pm.id
      LEFT JOIN crm_contacts cc ON p.client_id = cc.id
      WHERE p.id = ? AND p.company_id = ?
    `, [projectId, companyId]);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Parse JSON fields
    project.tags = project.tags ? JSON.parse(project.tags) : [];
    project.attachments = project.attachments ? JSON.parse(project.attachments) : [];

    // Get project tasks
    const tasks = await db.all(`
      SELECT 
        pt.*,
        u.first_name as assigned_first_name, u.last_name as assigned_last_name,
        u.profile_picture as assigned_profile_picture
      FROM project_tasks pt
      LEFT JOIN employees e ON pt.assigned_to = e.id
      LEFT JOIN users u ON e.user_id = u.id
      WHERE pt.project_id = ?
      ORDER BY pt.order_index ASC, pt.created_at ASC
    `, [projectId]);

    project.tasks = tasks;

    res.json({ project });

  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ message: 'Failed to get project' });
  }
});

// Create project
router.post('/:companyId/projects', requireCompanyAccess, requirePermission('manage_projects'), [
  body('name').trim().isLength({ min: 1, max: 200 }).withMessage('Project name is required'),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('status').optional().isIn(['planning', 'in_progress', 'on_hold', 'completed', 'cancelled']),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
  body('budget').optional().isNumeric(),
  body('startDate').optional().isISO8601(),
  body('endDate').optional().isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { companyId } = req.params;
    const {
      name, description, status = 'planning', priority = 'medium',
      startDate, endDate, budget, projectManagerId, clientId,
      tags = [], attachments = []
    } = req.body;

    // Validate project manager is an employee
    if (projectManagerId) {
      const employee = await db.get(
        'SELECT id FROM employees WHERE id = ? AND company_id = ? AND is_active = TRUE',
        [projectManagerId, companyId]
      );
      
      if (!employee) {
        return res.status(400).json({ message: 'Project manager is not an employee of this company' });
      }
    }

    // Validate client exists
    if (clientId) {
      const client = await db.get(
        'SELECT id FROM crm_contacts WHERE id = ? AND company_id = ?',
        [clientId, companyId]
      );
      
      if (!client) {
        return res.status(400).json({ message: 'Client not found' });
      }
    }

    const result = await db.run(`
      INSERT INTO projects (
        company_id, name, description, status, priority, start_date,
        end_date, budget, project_manager_id, client_id, tags, attachments
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      companyId, name, description, status, priority, startDate,
      endDate, budget, projectManagerId, clientId,
      JSON.stringify(tags), JSON.stringify(attachments)
    ]);

    res.status(201).json({
      message: 'Project created successfully',
      projectId: result.id
    });

  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ message: 'Failed to create project' });
  }
});

// Update project
router.put('/:companyId/projects/:projectId', requireCompanyAccess, requirePermission('manage_projects'), async (req, res) => {
  try {
    const { companyId, projectId } = req.params;
    const {
      name, description, status, priority, startDate, endDate,
      budget, actualCost, progressPercentage, projectManagerId,
      clientId, tags, attachments
    } = req.body;

    // Check if project exists
    const existingProject = await db.get(
      'SELECT id FROM projects WHERE id = ? AND company_id = ?',
      [projectId, companyId]
    );

    if (!existingProject) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Validate project manager if provided
    if (projectManagerId) {
      const employee = await db.get(
        'SELECT id FROM employees WHERE id = ? AND company_id = ? AND is_active = TRUE',
        [projectManagerId, companyId]
      );
      
      if (!employee) {
        return res.status(400).json({ message: 'Project manager is not an employee of this company' });
      }
    }

    await db.run(`
      UPDATE projects SET
        name = COALESCE(?, name),
        description = COALESCE(?, description),
        status = COALESCE(?, status),
        priority = COALESCE(?, priority),
        start_date = COALESCE(?, start_date),
        end_date = COALESCE(?, end_date),
        budget = COALESCE(?, budget),
        actual_cost = COALESCE(?, actual_cost),
        progress_percentage = COALESCE(?, progress_percentage),
        project_manager_id = COALESCE(?, project_manager_id),
        client_id = COALESCE(?, client_id),
        tags = COALESCE(?, tags),
        attachments = COALESCE(?, attachments),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      name, description, status, priority, startDate, endDate,
      budget, actualCost, progressPercentage, projectManagerId,
      clientId, tags ? JSON.stringify(tags) : null,
      attachments ? JSON.stringify(attachments) : null, projectId
    ]);

    res.json({ message: 'Project updated successfully' });

  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ message: 'Failed to update project' });
  }
});

// Delete project
router.delete('/:companyId/projects/:projectId', requireCompanyAccess, requirePermission('manage_projects'), async (req, res) => {
  try {
    const { companyId, projectId } = req.params;

    // Check if project exists
    const project = await db.get(
      'SELECT id FROM projects WHERE id = ? AND company_id = ?',
      [projectId, companyId]
    );

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Delete project and its tasks (cascade)
    await db.run('DELETE FROM projects WHERE id = ?', [projectId]);

    res.json({ message: 'Project deleted successfully' });

  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ message: 'Failed to delete project' });
  }
});

// Get project tasks
router.get('/:companyId/projects/:projectId/tasks', requireCompanyAccess, requirePermission('view_projects'), async (req, res) => {
  try {
    const { companyId, projectId } = req.params;
    const { status, assignedTo, priority } = req.query;

    // Verify project belongs to company
    const project = await db.get(
      'SELECT id FROM projects WHERE id = ? AND company_id = ?',
      [projectId, companyId]
    );

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    let query = `
      SELECT 
        pt.*,
        u.first_name as assigned_first_name, u.last_name as assigned_last_name,
        u.profile_picture as assigned_profile_picture
      FROM project_tasks pt
      LEFT JOIN employees e ON pt.assigned_to = e.id
      LEFT JOIN users u ON e.user_id = u.id
      WHERE pt.project_id = ?
    `;
    
    const params = [projectId];

    if (status) {
      query += ` AND pt.status = ?`;
      params.push(status);
    }

    if (assignedTo) {
      query += ` AND pt.assigned_to = ?`;
      params.push(assignedTo);
    }

    if (priority) {
      query += ` AND pt.priority = ?`;
      params.push(priority);
    }

    query += ` ORDER BY pt.order_index ASC, pt.created_at ASC`;

    const tasks = await db.all(query, params);

    res.json({ tasks });

  } catch (error) {
    console.error('Get project tasks error:', error);
    res.status(500).json({ message: 'Failed to get project tasks' });
  }
});

// Create project task
router.post('/:companyId/projects/:projectId/tasks', requireCompanyAccess, requirePermission('manage_projects'), [
  body('title').trim().isLength({ min: 1, max: 200 }).withMessage('Task title is required'),
  body('description').optional().trim(),
  body('status').optional().isIn(['todo', 'in_progress', 'review', 'completed']),
  body('priority').optional().isIn(['low', 'medium', 'high']),
  body('dueDate').optional().isISO8601(),
  body('estimatedHours').optional().isNumeric()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { companyId, projectId } = req.params;
    const {
      title, description, status = 'todo', priority = 'medium',
      assignedTo, dueDate, estimatedHours, parentTaskId, orderIndex = 0
    } = req.body;

    // Verify project belongs to company
    const project = await db.get(
      'SELECT id FROM projects WHERE id = ? AND company_id = ?',
      [projectId, companyId]
    );

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Validate assigned employee
    if (assignedTo) {
      const employee = await db.get(
        'SELECT id FROM employees WHERE id = ? AND company_id = ? AND is_active = TRUE',
        [assignedTo, companyId]
      );
      
      if (!employee) {
        return res.status(400).json({ message: 'Assigned user is not an employee of this company' });
      }
    }

    const result = await db.run(`
      INSERT INTO project_tasks (
        project_id, title, description, status, priority, assigned_to,
        due_date, estimated_hours, parent_task_id, order_index
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      projectId, title, description, status, priority, assignedTo,
      dueDate, estimatedHours, parentTaskId, orderIndex
    ]);

    res.status(201).json({
      message: 'Task created successfully',
      taskId: result.id
    });

  } catch (error) {
    console.error('Create project task error:', error);
    res.status(500).json({ message: 'Failed to create task' });
  }
});

// Update project task
router.put('/:companyId/projects/:projectId/tasks/:taskId', requireCompanyAccess, requirePermission('manage_projects'), async (req, res) => {
  try {
    const { companyId, projectId, taskId } = req.params;
    const {
      title, description, status, priority, assignedTo, dueDate,
      estimatedHours, actualHours, orderIndex
    } = req.body;

    // Verify task belongs to project and company
    const task = await db.get(`
      SELECT pt.id FROM project_tasks pt
      JOIN projects p ON pt.project_id = p.id
      WHERE pt.id = ? AND pt.project_id = ? AND p.company_id = ?
    `, [taskId, projectId, companyId]);

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    await db.run(`
      UPDATE project_tasks SET
        title = COALESCE(?, title),
        description = COALESCE(?, description),
        status = COALESCE(?, status),
        priority = COALESCE(?, priority),
        assigned_to = COALESCE(?, assigned_to),
        due_date = COALESCE(?, due_date),
        estimated_hours = COALESCE(?, estimated_hours),
        actual_hours = COALESCE(?, actual_hours),
        order_index = COALESCE(?, order_index),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      title, description, status, priority, assignedTo, dueDate,
      estimatedHours, actualHours, orderIndex, taskId
    ]);

    // Update project progress if task status changed to completed
    if (status === 'completed') {
      const projectStats = await db.get(`
        SELECT 
          COUNT(*) as total_tasks,
          COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_tasks
        FROM project_tasks
        WHERE project_id = ?
      `, [projectId]);

      const progressPercentage = Math.round((projectStats.completed_tasks / projectStats.total_tasks) * 100);

      await db.run(
        'UPDATE projects SET progress_percentage = ? WHERE id = ?',
        [progressPercentage, projectId]
      );
    }

    res.json({ message: 'Task updated successfully' });

  } catch (error) {
    console.error('Update project task error:', error);
    res.status(500).json({ message: 'Failed to update task' });
  }
});

// Delete project task
router.delete('/:companyId/projects/:projectId/tasks/:taskId', requireCompanyAccess, requirePermission('manage_projects'), async (req, res) => {
  try {
    const { companyId, projectId, taskId } = req.params;

    // Verify task belongs to project and company
    const task = await db.get(`
      SELECT pt.id FROM project_tasks pt
      JOIN projects p ON pt.project_id = p.id
      WHERE pt.id = ? AND pt.project_id = ? AND p.company_id = ?
    `, [taskId, projectId, companyId]);

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    await db.run('DELETE FROM project_tasks WHERE id = ?', [taskId]);

    res.json({ message: 'Task deleted successfully' });

  } catch (error) {
    console.error('Delete project task error:', error);
    res.status(500).json({ message: 'Failed to delete task' });
  }
});

// Get project statistics
router.get('/:companyId/projects/stats', requireCompanyAccess, requirePermission('view_projects'), async (req, res) => {
  try {
    const { companyId } = req.params;

    // Project counts by status
    const statusCounts = await db.all(`
      SELECT status, COUNT(*) as count
      FROM projects
      WHERE company_id = ?
      GROUP BY status
    `, [companyId]);

    // Budget vs actual cost
    const budgetStats = await db.get(`
      SELECT 
        COALESCE(SUM(budget), 0) as total_budget,
        COALESCE(SUM(actual_cost), 0) as total_actual_cost,
        COUNT(*) as total_projects
      FROM projects
      WHERE company_id = ?
    `, [companyId]);

    // Overdue projects
    const overdueProjects = await db.all(`
      SELECT id, name, end_date, priority
      FROM projects
      WHERE company_id = ? AND status NOT IN ('completed', 'cancelled')
        AND end_date < DATE('now')
      ORDER BY end_date ASC
    `, [companyId]);

    // Upcoming deadlines (next 7 days)
    const upcomingDeadlines = await db.all(`
      SELECT id, name, end_date, priority, progress_percentage
      FROM projects
      WHERE company_id = ? AND status NOT IN ('completed', 'cancelled')
        AND end_date BETWEEN DATE('now') AND DATE('now', '+7 days')
      ORDER BY end_date ASC
    `, [companyId]);

    // Team workload
    const teamWorkload = await db.all(`
      SELECT 
        u.first_name, u.last_name, u.profile_picture,
        COUNT(pt.id) as active_tasks,
        COUNT(CASE WHEN pt.status = 'completed' THEN 1 END) as completed_tasks
      FROM employees e
      JOIN users u ON e.user_id = u.id
      LEFT JOIN project_tasks pt ON e.id = pt.assigned_to 
        AND pt.project_id IN (SELECT id FROM projects WHERE company_id = ?)
      WHERE e.company_id = ? AND e.is_active = TRUE
      GROUP BY e.id, u.first_name, u.last_name, u.profile_picture
      ORDER BY active_tasks DESC
    `, [companyId, companyId]);

    res.json({
      statusCounts,
      budgetStats,
      overdueProjects,
      upcomingDeadlines,
      teamWorkload
    });

  } catch (error) {
    console.error('Get project stats error:', error);
    res.status(500).json({ message: 'Failed to get project statistics' });
  }
});

module.exports = router;