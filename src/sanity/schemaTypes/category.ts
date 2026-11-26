import { defineField, defineType } from 'sanity';
import { TagIcon } from '@sanity/icons/Tag';

export const category = defineType({
	name: 'category',
	title: 'Category',
	type: 'document',
	icon: TagIcon,
	fields: [
		defineField({ name: 'title', type: 'string', validation: (r) => r.required() }),
		defineField({
			name: 'slug',
			type: 'slug',
			options: { source: 'title', maxLength: 96 },
			validation: (r) => r.required(),
		}),
		defineField({ name: 'description', type: 'text', rows: 3 }),
	],
});
