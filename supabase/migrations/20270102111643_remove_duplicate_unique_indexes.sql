-- Keep the constraint-backed unique indexes; remove redundant standalone duplicates.
drop index if exists public.exam_marks_student_subject_exam_unique;
drop index if exists public.teacher_class_assignment_unique;
