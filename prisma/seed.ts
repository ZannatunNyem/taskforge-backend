import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({ adapter });

const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000);

const ids = {
  projects: [
    '10000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000003',
  ],
  tasks: [
    '20000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000003',
    '20000000-0000-4000-8000-000000000004',
    '20000000-0000-4000-8000-000000000005',
    '20000000-0000-4000-8000-000000000006',
    '20000000-0000-4000-8000-000000000007',
    '20000000-0000-4000-8000-000000000008',
    '20000000-0000-4000-8000-000000000009',
  ],
  meetings: [
    '30000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000002',
  ],
  announcements: [
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000002',
  ],
  comments: [
    '50000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000002',
    '50000000-0000-4000-8000-000000000003',
  ],
  notifications: [
    '60000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000002',
    '60000000-0000-4000-8000-000000000003',
  ],
  activity: [
    '70000000-0000-4000-8000-000000000001',
    '70000000-0000-4000-8000-000000000002',
    '70000000-0000-4000-8000-000000000003',
  ],
};

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing from your .env file.');
  }

  const adminEmail = process.env.DEMO_ADMIN_EMAIL;

  const admin = await prisma.user.findFirst({
    where: adminEmail
      ? { email: adminEmail, role: 'ADMIN', isActive: true }
      : { role: 'ADMIN', isActive: true },
  });

  if (!admin) {
    throw new Error(
      'No active ADMIN found. Check DEMO_ADMIN_EMAIL in your .env file.',
    );
  }

  const users = await prisma.user.findMany({
    where: { isActive: true },
    orderBy: { createdAt: 'asc' },
  });

  const assignedUsers = users.length ? users : [admin];

  console.log(`Using admin account: ${admin.email}`);
  console.log(`Found ${assignedUsers.length} active user(s).`);

  const projectData = [
    {
      id: ids.projects[0],
      name: 'Website Redesign',
      description:
        'Redesign the company website with a modern interface and improved user experience.',
      status: 'ACTIVE' as const,
      startDate: daysFromNow(-10),
      dueDate: daysFromNow(20),
    },
    {
      id: ids.projects[1],
      name: 'Mobile App Development',
      description:
        'Plan and develop a responsive mobile application for customers.',
      status: 'PLANNING' as const,
      startDate: daysFromNow(3),
      dueDate: daysFromNow(45),
    },
    {
      id: ids.projects[2],
      name: 'Marketing Campaign',
      description: 'Prepare and launch the next digital marketing campaign.',
      status: 'COMPLETED' as const,
      startDate: daysFromNow(-40),
      dueDate: daysFromNow(-5),
    },
  ];

  for (const project of projectData) {
    await prisma.project.upsert({
      where: { id: project.id },
      update: {
        name: project.name,
        description: project.description,
        status: project.status,
        startDate: project.startDate,
        dueDate: project.dueDate,
        createdById: admin.id,
      },
      create: {
        ...project,
        createdById: admin.id,
      },
    });

    for (const user of assignedUsers) {
      await prisma.projectMember.upsert({
        where: {
          projectId_userId: {
            projectId: project.id,
            userId: user.id,
          },
        },
        update: { addedById: admin.id },
        create: {
          projectId: project.id,
          userId: user.id,
          addedById: admin.id,
        },
      });
    }
  }

  console.log('Projects and project members created.');

  const taskData = [
    {
      id: ids.tasks[0],
      projectId: ids.projects[0],
      title: 'Design homepage',
      description: 'Create the new homepage layout and visual direction.',
      category: 'Design',
      status: 'COMPLETED' as const,
      priority: 'HIGH' as const,
      assignedToId: assignedUsers[0].id,
      dueDate: daysFromNow(-2),
      position: 1,
    },
    {
      id: ids.tasks[1],
      projectId: ids.projects[0],
      title: 'Develop responsive navigation',
      description: 'Build the desktop and mobile navigation.',
      category: 'Development',
      status: 'IN_PROGRESS' as const,
      priority: 'HIGH' as const,
      assignedToId: assignedUsers[0].id,
      dueDate: daysFromNow(4),
      position: 2,
    },
    {
      id: ids.tasks[2],
      projectId: ids.projects[0],
      title: 'Test website responsiveness',
      description: 'Test layouts across desktop, tablet, and mobile.',
      category: 'QA',
      status: 'TODO' as const,
      priority: 'MEDIUM' as const,
      assignedToId: assignedUsers[0].id,
      dueDate: daysFromNow(10),
      position: 3,
    },
    {
      id: ids.tasks[3],
      projectId: ids.projects[1],
      title: 'Prepare application requirements',
      description: 'Document the main features and user requirements.',
      category: 'Planning',
      status: 'IN_PROGRESS' as const,
      priority: 'URGENT' as const,
      assignedToId: assignedUsers[0].id,
      dueDate: daysFromNow(5),
      position: 1,
    },
    {
      id: ids.tasks[4],
      projectId: ids.projects[1],
      title: 'Create application UI',
      description: 'Prepare the main application screens.',
      category: 'Design',
      status: 'TODO' as const,
      priority: 'HIGH' as const,
      assignedToId: assignedUsers[0].id,
      dueDate: daysFromNow(15),
      position: 2,
    },
    {
      id: ids.tasks[5],
      projectId: ids.projects[1],
      title: 'Set up API integration',
      description: 'Connect the application with backend endpoints.',
      category: 'Development',
      status: 'BLOCKED' as const,
      priority: 'MEDIUM' as const,
      assignedToId: assignedUsers[0].id,
      dueDate: daysFromNow(25),
      position: 3,
    },
    {
      id: ids.tasks[6],
      projectId: ids.projects[2],
      title: 'Prepare campaign content',
      description: 'Write and review campaign content.',
      category: 'Content',
      status: 'COMPLETED' as const,
      priority: 'MEDIUM' as const,
      assignedToId: assignedUsers[0].id,
      dueDate: daysFromNow(-20),
      position: 1,
    },
    {
      id: ids.tasks[7],
      projectId: ids.projects[2],
      title: 'Publish social media posts',
      description: 'Publish the approved campaign posts.',
      category: 'Marketing',
      status: 'COMPLETED' as const,
      priority: 'HIGH' as const,
      assignedToId: assignedUsers[0].id,
      dueDate: daysFromNow(-10),
      position: 2,
    },
    {
      id: ids.tasks[8],
      projectId: ids.projects[2],
      title: 'Review campaign results',
      description: 'Review engagement and campaign performance.',
      category: 'Analytics',
      status: 'COMPLETED' as const,
      priority: 'LOW' as const,
      assignedToId: assignedUsers[0].id,
      dueDate: daysFromNow(-5),
      position: 3,
    },
  ];

  for (const task of taskData) {
    await prisma.task.upsert({
      where: { id: task.id },
      update: {
        ...task,
        createdById: admin.id,
      },
      create: {
        ...task,
        createdById: admin.id,
      },
    });
  }

  const subtasks = [
    {
      id: '21000000-0000-4000-8000-000000000001',
      projectId: ids.projects[0],
      parentTaskId: ids.tasks[0],
      title: 'Create homepage wireframe',
      description: 'Prepare the initial homepage wireframe.',
      category: 'Design',
      status: 'COMPLETED' as const,
      priority: 'MEDIUM' as const,
    },
    {
      id: '21000000-0000-4000-8000-000000000002',
      projectId: ids.projects[0],
      parentTaskId: ids.tasks[0],
      title: 'Finalize color and typography',
      description: 'Choose and document the design system.',
      category: 'Design',
      status: 'COMPLETED' as const,
      priority: 'LOW' as const,
    },
    {
      id: '21000000-0000-4000-8000-000000000003',
      projectId: ids.projects[1],
      parentTaskId: ids.tasks[3],
      title: 'Document user flows',
      description: 'Map the main application user journeys.',
      category: 'Planning',
      status: 'IN_PROGRESS' as const,
      priority: 'HIGH' as const,
    },
  ];

  for (const task of subtasks) {
    await prisma.task.upsert({
      where: { id: task.id },
      update: {
        ...task,
        assignedToId: assignedUsers[0].id,
        createdById: admin.id,
      },
      create: {
        ...task,
        assignedToId: assignedUsers[0].id,
        createdById: admin.id,
      },
    });
  }

  console.log('Tasks and subtasks created.');

  const commentData = [
    {
      id: ids.comments[0],
      taskId: ids.tasks[0],
      content: 'The homepage design has been approved.',
    },
    {
      id: ids.comments[1],
      taskId: ids.tasks[1],
      content: 'Navigation development is in progress.',
    },
    {
      id: ids.comments[2],
      taskId: ids.tasks[3],
      content: 'Please review the requirements before development starts.',
    },
  ];

  for (const comment of commentData) {
    await prisma.taskComment.upsert({
      where: { id: comment.id },
      update: { ...comment, userId: admin.id },
      create: { ...comment, userId: admin.id },
    });
  }

  const meetingData = [
    {
      id: ids.meetings[0],
      title: 'Weekly Project Review',
      description: 'Review project progress and discuss blockers.',
      agenda: 'Progress updates, blockers, and next steps.',
      startAt: daysFromNow(1),
      endAt: new Date(daysFromNow(1).getTime() + 60 * 60 * 1000),
      location: 'Meeting Room A',
      status: 'SCHEDULED' as const,
    },
    {
      id: ids.meetings[1],
      title: 'Mobile App Planning',
      description: 'Discuss the mobile application development plan.',
      agenda: 'Requirements, milestones, and responsibilities.',
      startAt: daysFromNow(3),
      endAt: new Date(daysFromNow(3).getTime() + 60 * 60 * 1000),
      location: 'Online Meeting',
      meetingLink: 'https://meet.google.com/',
      status: 'SCHEDULED' as const,
    },
  ];

  for (const meeting of meetingData) {
    await prisma.meeting.upsert({
      where: { id: meeting.id },
      update: { ...meeting, createdById: admin.id },
      create: { ...meeting, createdById: admin.id },
    });

    for (const user of assignedUsers) {
      await prisma.meetingAttendee.upsert({
        where: {
          meetingId_userId: {
            meetingId: meeting.id,
            userId: user.id,
          },
        },
        update: { attendanceStatus: 'INVITED' },
        create: {
          meetingId: meeting.id,
          userId: user.id,
          attendanceStatus: 'INVITED',
        },
      });
    }
  }

  console.log('Meetings created.');

  const announcementData = [
    {
      id: ids.announcements[0],
      title: 'Welcome to Taskforge',
      content:
        'Welcome to Taskforge. Use the dashboard to follow projects, manage tasks, and stay updated with team activities.',
      priority: 'IMPORTANT' as const,
      publishedAt: new Date(),
      expiresAt: daysFromNow(60),
    },
    {
      id: ids.announcements[1],
      title: 'Weekly Progress Updates',
      content:
        'Please keep your assigned tasks updated and share progress during the weekly project review.',
      priority: 'NORMAL' as const,
      publishedAt: new Date(),
      expiresAt: daysFromNow(30),
    },
  ];

  for (const announcement of announcementData) {
    await prisma.announcement.upsert({
      where: { id: announcement.id },
      update: { ...announcement, createdById: admin.id },
      create: { ...announcement, createdById: admin.id },
    });

    for (const user of assignedUsers) {
      await prisma.announcementRecipient.upsert({
        where: {
          announcementId_userId: {
            announcementId: announcement.id,
            userId: user.id,
          },
        },
        update: {},
        create: {
          announcementId: announcement.id,
          userId: user.id,
        },
      });
    }
  }

  console.log('Announcements created.');

  const notificationData = [
    {
      id: ids.notifications[0],
      title: 'Task completed',
      message: 'The homepage design task has been completed.',
      type: 'TASK_UPDATED' as const,
      entityType: 'TASK',
      entityId: ids.tasks[0],
    },
    {
      id: ids.notifications[1],
      title: 'Meeting invitation',
      message: 'You have been invited to the Weekly Project Review.',
      type: 'MEETING_INVITATION' as const,
      entityType: 'MEETING',
      entityId: ids.meetings[0],
    },
    {
      id: ids.notifications[2],
      title: 'New announcement',
      message: 'A new team announcement has been published.',
      type: 'ANNOUNCEMENT' as const,
      entityType: 'ANNOUNCEMENT',
      entityId: ids.announcements[0],
    },
  ];

  for (let i = 0; i < notificationData.length; i++) {
    const notification = notificationData[i];
    const user = assignedUsers[i % assignedUsers.length];

    await prisma.notification.upsert({
      where: { id: notification.id },
      update: {
        ...notification,
        userId: user.id,
        isRead: false,
      },
      create: {
        ...notification,
        userId: user.id,
      },
    });
  }

  console.log('Notifications created.');

  const activityData = [
    {
      id: ids.activity[0],
      action: 'created',
      entityType: 'PROJECT',
      entityId: ids.projects[0],
    },
    {
      id: ids.activity[1],
      action: 'created',
      entityType: 'TASK',
      entityId: ids.tasks[0],
    },
    {
      id: ids.activity[2],
      action: 'created',
      entityType: 'MEETING',
      entityId: ids.meetings[0],
    },
  ];

  for (const activity of activityData) {
    await prisma.activityLog.upsert({
      where: { id: activity.id },
      update: { ...activity, actorId: admin.id },
      create: { ...activity, actorId: admin.id },
    });
  }

  console.log('Activity logs created.');
  console.log('\nTaskforge sample data successfully seeded.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
