typedef unsigned int uint32_t;

volatile uint32_t shared_value = 222;

uint32_t provider_y_get(void)
{
    return shared_value;
}
