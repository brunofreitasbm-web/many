ALTER TABLE "Automation" ADD COLUMN "storyReplyEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Automation" ADD COLUMN "zernioPostId" TEXT;
ALTER TABLE "Automation" ADD COLUMN "publishAt" TIMESTAMP(3);
ALTER TABLE "Automation" ADD COLUMN "publishError" TEXT;
