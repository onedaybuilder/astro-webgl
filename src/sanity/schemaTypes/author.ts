import { defineField, defineType } from 'sanity';
import { UserIcon } from '@sanity/icons/User';

export const author = defineType({
	name: 'author',
	title: 'Author',
	type: 'document',
	icon: UserIcon,
	fields: [
		defineField({ name: 'name', type: 'string', validation: (r) => r.required() }),
		defineField({
			name: 'slug',
			type: 'slug',
			options: { source: 'name', maxLength: 96 },
		}),
		defineField({ name: 'role', type: 'string' }),
		defineField({ name: 'bio', type: 'text', rows: 3 }),
	],
	preview: { select: { title: 'name', subtitle: 'role' } },
});
