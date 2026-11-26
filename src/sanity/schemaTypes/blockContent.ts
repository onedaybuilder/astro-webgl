import { defineArrayMember, defineType } from 'sanity';

/** Rich text used for blog post bodies. */
export const blockContent = defineType({
	name: 'blockContent',
	title: 'Block content',
	type: 'array',
	of: [
		defineArrayMember({
			type: 'block',
			styles: [
				{ title: 'Normal', value: 'normal' },
				{ title: 'Heading 2', value: 'h2' },
				{ title: 'Heading 3', value: 'h3' },
				{ title: 'Quote', value: 'blockquote' },
			],
			lists: [
				{ title: 'Bullet', value: 'bullet' },
				{ title: 'Numbered', value: 'number' },
			],
			marks: {
				decorators: [
					{ title: 'Strong', value: 'strong' },
					{ title: 'Emphasis', value: 'em' },
				],
				annotations: [
					{
						name: 'link',
						type: 'object',
						title: 'Link',
						fields: [{ name: 'href', type: 'url', title: 'URL' }],
					},
				],
			},
		}),
		defineArrayMember({
			type: 'image',
			options: { hotspot: true },
			fields: [
				{ name: 'alt', type: 'string', title: 'Alternative text' },
				{ name: 'caption', type: 'string', title: 'Caption' },
			],
		}),
	],
});
