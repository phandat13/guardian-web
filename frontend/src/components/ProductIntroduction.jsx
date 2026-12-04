import dalbaTruffle from '../assets/products/editorial/dalba-first-spray-truffle.webp'
import dalbaFormula from '../assets/products/editorial/dalba-first-spray-formula.webp'
import dalbaApplication from '../assets/products/editorial/dalba-first-spray-application.webp'

const dalbaSource = 'https://dalba.com/vi/products/dalba-white-truffle-first-spray-serum'

const introductions = {
  'GDN-3033628': {
    lead: 'Tinh chất dưỡng ẩm dạng phun sương của d’Alba, thương hiệu đến từ Hàn Quốc. Chai 100 ml chứa hai lớp dầu và tinh chất. Khi lắc đều, hai lớp hòa vào nhau và được xịt thành màn sương mịn, cho bề mặt da cảm giác mềm ẩm và vẻ căng bóng nhẹ.',
    bestFor: 'Da khô, da có cảm giác căng sau khi rửa mặt hoặc khi ngồi lâu trong phòng điều hòa.',
    hero: { src: dalbaTruffle, alt: 'Chai d’Alba White Truffle First Spray Serum 100 ml đặt cạnh nấm truffle' },
    sections: [
      {
        heading: 'Vì sao phải lắc chai trước khi xịt?',
        text: 'Lớp dầu vàng nổi lên trên lớp tinh chất khi để yên. Lắc đều trước mỗi lần dùng để vòi xịt phân tán cả hai lớp cùng lúc.',
        points: [
          ['Lớp tinh chất', 'Có chiết xuất nấm truffle trắng và niacinamide. Glycerin và hyaluronic acid thủy phân trong công thức giúp giữ nước trên bề mặt da.'],
          ['Lớp dầu dưỡng', 'Có dầu bơ và dầu hạt hướng dương, giúp làm mềm da và giữ lại độ ẩm sau khi xịt.'],
        ],
        image: { src: dalbaFormula, alt: 'Chai serum trong suốt cho thấy lớp dầu vàng và lớp tinh chất bên trong' },
      },
      {
        heading: 'Dùng serum vào bước nào?',
        points: [
          ['Sau khi rửa mặt', 'Lắc chai, nhắm mắt và phun sương đều lên mặt. Sau đó tiếp tục với kem dưỡng. Vào buổi sáng, thoa kem chống nắng ở bước cuối.'],
          ['Trước khi trang điểm', 'Xịt một lớp mỏng để bổ sung độ ẩm cho da trước khi tán nền.'],
          ['Trong ngày', 'Xịt nhẹ khi da thấy khô căng hoặc khi muốn lớp nền trông bớt khô.'],
        ],
        image: { src: dalbaApplication, alt: 'Người dùng nhắm mắt khi xịt serum dạng sương lên mặt' },
      },
    ],
    note: 'Sản phẩm có hương liệu. Nếu da dễ phản ứng với hương liệu, hãy xem bảng thành phần trên bao bì trước khi dùng.',
    imageSource: dalbaSource,
  },
}

export default function ProductIntroduction({ product, title, description }) {
  const content = introductions[product.sku]
  if (!content) {
    return (
      <section id="tab-intro" className="detail-intro">
        <h2>{title}</h2>
        {description && !description.startsWith('Sản phẩm được đối chiếu')
          ? <p>{description}</p>
          : <p>Xem thông tin từ Guardian và hướng dẫn trên bao bì của phiên bản {product.volumeLabel || 'này'}.</p>}
      </section>
    )
  }

  return (
    <section id="tab-intro" className="detail-intro product-story" aria-labelledby="product-story-title">
      <div className="product-story-lead">
        <div>
          <h2 id="product-story-title">{title}</h2>
          <p>{content.lead}</p>
          <div className="product-story-fit"><strong>Phù hợp khi nào?</strong><p>{content.bestFor}</p></div>
        </div>
        <StoryPhoto photo={content.hero} />
      </div>

      {content.sections.map(({ heading, text, points, image }) => (
        <div className="product-story-section" key={heading}>
          <div className="product-story-copy">
            <h3>{heading}</h3>
            {text && <p>{text}</p>}
            <dl>
              {points.map(([name, detail]) => (
                <div key={name}><dt>{name}</dt><dd>{detail}</dd></div>
              ))}
            </dl>
          </div>
          <StoryPhoto photo={image} />
        </div>
      ))}

      <p className="product-story-note"><strong>Lưu ý khi dùng</strong> {content.note}</p>
      <a className="textbtn product-story-credit" href={content.imageSource} target="_blank" rel="noreferrer">
        Thông tin và ảnh minh họa từ d’Alba
      </a>
    </section>
  )
}

function StoryPhoto({ photo }) {
  return <img className="product-story-photo" src={photo.src} alt={photo.alt}
    width="800" height="894" loading="lazy" decoding="async" />
}
