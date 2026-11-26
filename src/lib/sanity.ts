import { sanityClient } from 'sanity:client';
import { createImageUrlBuilder, type SanityImageSource } from '@sanity/image-url';
import type { PortableTextBlock } from '@portabletext/types';

const builder = createImageUrlBuilder(sanityClient);
export const urlFor = (source: SanityImageSource) => builder.image(source).auto('format');

export interface Category {
	_id: string;
	title: string;
	slug: string;
	description?: string;
	postCount?: number;
}

export interface PostSummary {
	_id: string;
	title: string;
	slug: string;
	excerpt?: string;
	publishedAt: string;
	mainImage?: SanityImageSource & { alt?: string };
	categories: Pick<Category, 'title' | 'slug'>[];
	author?: { name: string; role?: string };
	readingMinutes?: number;
}

export interface Post extends PostSummary {
	body: PortableTextBlock[];
	author?: { name: string; role?: string; bio?: string };
}

const summaryFields = /* groq */ `
	_id,
	title,
	"slug": slug.current,
	excerpt,
	publishedAt,
	mainImage,
	"categories": categories[]->{ title, "slug": slug.current },
	"author": author->{ name, role },
	"readingMinutes": round(length(pt::text(body)) / 5 / 220)
`;

export function getPosts(limit?: number): Promise<PostSummary[]> {
	const range = limit ? `[0...${limit}]` : '';
	return sanityClient.fetch(
		`*[_type == "post" && defined(slug.current)] | order(publishedAt desc) ${range} { ${summaryFields} }`,
	);
}

export function getPost(slug: string): Promise<Post | null> {
	return sanityClient.fetch(
		`*[_type == "post" && slug.current == $slug][0] {
			${summaryFields},
			body,
			"author": author->{ name, role, bio }
		}`,
		{ slug },
	);
}

export function getCategories(): Promise<Category[]> {
	return sanityClient.fetch(
		`*[_type == "category"] | order(title asc) {
			_id,
			title,
			"slug": slug.current,
			description,
			"postCount": count(*[_type == "post" && references(^._id)])
		}`,
	);
}

export function getPostsByCategory(categoryId: string): Promise<PostSummary[]> {
	return sanityClient.fetch(
		`*[_type == "post" && references($categoryId)] | order(publishedAt desc) { ${summaryFields} }`,
		{ categoryId },
	);
}

export const formatDate = (iso: string) =>
	new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
