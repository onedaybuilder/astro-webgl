import { defineArrayMember, defineField, defineType } from 'sanity';
import { DocumentTextIcon } from '@sanity/icons/DocumentText';

export const post = defineType({
	name: 'post',
	title: 'Blog post',
	type: 'document',
	icon: DocumentTextIcon,
	fields: [
		defineField({ name: 'title', type: 'string', validation: (r) => r.required() }),
		defineField({
			name: 'slug',
			type: 'slug',
			options: { source: 'title', maxLength: 96 },
			validation: (r) => r.required(),
		}),
		defineField({
			name: 'excerpt',
			type: 'text',
			rows: 3,
			description: 'Shown on blog cards and in search results.',
			validation: (r) => r.max(220),
		}),
		defineField({
			name: 'mainImage',
			title: 'Main image',
			type: 'image',
			options: { hotspot: true },
			fields: [{ name: 'alt', type: 'string', title: 'Alternative text' }],
		}),
		defineField({
			name: 'categories',
			type: 'array',
			of: [defineArrayMember({ type: 'reference', to: [{ type: 'category' }] })],
			validation: (r) => r.min(1).unique(),
		}),
		defineField({ name: 'author', type: 'reference', to: [{ type: 'author' }] }),
		defineField({
			name: 'publishedAt',
			title: 'Published at',
			type: 'datetime',
			initialValue: () => new Date().toISOString(),
		}),
		defineField({ name: 'body', type: 'blockContent' }),
	],
	orderings: [
		{ title: 'Newest first', name: 'publishedAtDesc', by: [{ field: 'publishedAt', direction: 'desc' }] },
	],
	preview: {
		select: { title: 'title', author: 'author.name', media: 'mainImage' },
		prepare: ({ title, author, media }) => ({ title, subtitle: author && `by ${author}`, media }),
	},
});
