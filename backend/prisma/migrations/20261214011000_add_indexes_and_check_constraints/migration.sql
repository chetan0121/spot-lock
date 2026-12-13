-- CreateIndex
CREATE INDEX "Event_dateTime_idx" ON "Event"("dateTime");

-- CreateIndex
CREATE INDEX "Event_ticketPrice_idx" ON "Event"("ticketPrice");

-- CreateIndex
CREATE INDEX "Event_category_idx" ON "Event"("category");

-- CreateIndex
CREATE INDEX "Event_endsAt_idx" ON "Event"("endsAt");

-- CreateIndex
CREATE INDEX "Booking_userId_createdAt_idx" ON "Booking"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Booking_eventId_idx" ON "Booking"("eventId");

-- Essential data-integrity CHECK constraints
ALTER TABLE "Event"
  ADD CONSTRAINT "Event_ticketPrice_check" CHECK ("ticketPrice" >= 0 AND "ticketPrice" <= 10000000),
  ADD CONSTRAINT "Event_totalSeats_check" CHECK ("totalSeats" >= 1 AND "totalSeats" <= 10000000),
  ADD CONSTRAINT "Event_availableSeats_check" CHECK ("availableSeats" >= 0 AND "availableSeats" <= "totalSeats"),
  ADD CONSTRAINT "Event_endsAt_after_dateTime_check" CHECK ("endsAt" > "dateTime");

ALTER TABLE "Booking"
  ADD CONSTRAINT "Booking_tickets_check" CHECK ("tickets" >= 1),
  ADD CONSTRAINT "Booking_totalPrice_check" CHECK ("totalPrice" >= 0 AND "totalPrice" <= 2000000000);
